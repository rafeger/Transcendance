// Duel en ligne de commande : deux joueurs (Alice et Bob, comptes de démo
// du seed) jouent une partie complète contre le backend, sans front.
//
// Lancement (conteneurs de dev démarrés avec `make dev`) :
//   podman compose -f dev/compose.yml -p transcendance_dev exec backend npx tsx scripts/duel.ts
//
// Variables facultatives :
//   DUEL_URL         adresse du backend      (défaut : http://localhost:3000)
//   DUEL_QUESTIONS   5, 10 ou 15             (défaut : 5)
//   DUEL_CATEGORY    opentdbId ou vide = Mix (défaut : Mix)
//   DUEL_DIFFICULTY  easy / medium / hard ou vide = Mix
//   DUEL_SECONDS     10, 15, 20 ou 30 s par question (défaut : 15)
//   DUEL_USERS       "email:mdp,email:mdp"   (défaut : alice / bob du seed)
//
// La partie démarre toute seule quand le salon (2 places) est plein et que
// les deux joueurs sont prêts : l'accusé du « prêt » de Bob arrive une fois
// la partie préparée (ou refusée, ex. QUESTIONS_UNAVAILABLE).
//
// Alice répond toujours le premier choix, Bob le dernier : le résultat est
// aléatoire, mais toute la mécanique (accusés, timer, points, classement)
// est vérifiée. Le script s'arrête avec un code d'erreur au moindre refus.

import { io, type Socket } from 'socket.io-client';
import type {
  Ack,
  ClientToServerEvents,
  GameOverPayload,
  QuestionPayload,
  RevealPayload,
  RoomSettings,
  RoomState,
  ServerToClientEvents,
} from '../src/game/protocol.js';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const URL = process.env.DUEL_URL ?? 'http://localhost:3000';
const SETTINGS: RoomSettings = {
  questionCount: Number(
    process.env.DUEL_QUESTIONS ?? 5,
  ) as RoomSettings['questionCount'],
  category: process.env.DUEL_CATEGORY
    ? Number(process.env.DUEL_CATEGORY)
    : null,
  difficulty: (process.env.DUEL_DIFFICULTY ||
    null) as RoomSettings['difficulty'],
  secondsPerQuestion: Number(
    process.env.DUEL_SECONDS ?? 15,
  ) as RoomSettings['secondsPerQuestion'],
};
const USERS = (
  process.env.DUEL_USERS ?? 'alice@example.com:alice123,bob@example.com:bob123'
)
  .split(',')
  .map((pair) => {
    const [email, password] = pair.split(':');
    return { email, password };
  });

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

/** Connexion HTTP : renvoie le cookie access_token posé par /api/auth/login. */
async function login(email: string, password: string): Promise<string> {
  const res = await fetch(`${URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok)
    fail(
      `login ${email} : HTTP ${res.status} (comptes de démo seedés ? SEED_DEMO_USERS=true)`,
    );
  const cookie = res.headers
    .getSetCookie()
    .find((c) => c.startsWith('access_token='));
  if (!cookie) fail(`login ${email} : pas de cookie access_token`);
  return cookie.split(';')[0];
}

function connect(cookie: string): Promise<GameSocket> {
  const socket: GameSocket = io(URL, {
    transports: ['websocket'],
    extraHeaders: { cookie },
    reconnection: false,
  });
  return new Promise((resolve) => {
    socket.once('session:ready', () => resolve(socket));
    socket.once('connect_error', (err) =>
      fail(`connexion socket refusée : ${err.message}`),
    );
  });
}

/** Envoie un événement et attend l'accusé de réception ; quitte si ok: false. */
async function send<T extends object>(
  socket: GameSocket,
  label: string,
  emit: (s: GameSocket) => Promise<Ack<T>>,
): Promise<T> {
  const res = await emit(socket.timeout(5_000));
  if (!res.ok) fail(`${label} refusé : ${JSON.stringify(res)}`);
  return res;
}

async function main(): Promise<void> {
  console.log(`🎮 Duel sur ${URL} — réglages ${JSON.stringify(SETTINGS)}`);
  const [aliceCookie, bobCookie] = await Promise.all(
    USERS.map((u) => login(u.email, u.password)),
  );
  const [alice, bob] = await Promise.all([
    connect(aliceCookie),
    connect(bobCookie),
  ]);
  const names = new Map<number, string>();

  const { room } = await send<{ room: RoomState }>(alice, 'room:create', (s) =>
    s.emitWithAck('room:create', {
      name: 'Duel CLI',
      maxPlayers: 2,
      isPublic: false,
    }),
  );
  const joined = await send<{ room: RoomState }>(bob, 'room:join', (s) =>
    s.emitWithAck('room:join', { roomCode: room.code }),
  );
  for (const p of joined.room.players) names.set(p.userId, p.displayName);
  console.log(
    `🏠 Salon ${room.code} : ${[...names.values()].join(' contre ')}`,
  );

  await send(alice, 'room:settings', (s) =>
    s.emitWithAck('room:settings', SETTINGS),
  );
  const players: [GameSocket, (q: QuestionPayload) => string][] = [
    [alice, (q) => q.choices[0].id],
    [bob, (q) => q.choices[q.choices.length - 1].id],
  ];
  for (const [socket, pick] of players) {
    socket.on('question:new', (q) => {
      const choiceId = pick(q) as QuestionPayload['choices'][number]['id'];
      void send(socket, 'answer:submit', (s) =>
        s.emitWithAck('answer:submit', { questionIndex: q.index, choiceId }),
      );
    });
  }
  alice.on('game:countdown', (c) =>
    console.log(`⏳ Départ dans ${c.startsAt - c.ts} ms`),
  );
  alice.on('question:new', (q) => {
    console.log(
      `\n❓ ${q.index + 1}/${q.total} [${q.category} · ${q.difficulty}] ${q.text}`,
    );
    for (const c of q.choices) console.log(`   ${c.id}) ${c.text}`);
  });
  alice.on('question:reveal', (r: RevealPayload) => {
    const line = r.results
      .map(
        (x) =>
          `${names.get(x.userId)} ${x.choiceId ?? '-'} ${x.correct ? '✓' : '✗'} +${x.points}`,
      )
      .join(' | ');
    console.log(`   ✅ ${r.correctChoiceId}  →  ${line}`);
  });

  const over = new Promise<GameOverPayload>((resolve) =>
    alice.once('game:over', resolve),
  );
  // écouteurs en place : le « prêt » de Bob remplit le salon et lance la partie
  await send(alice, 'room:ready', (s) =>
    s.emitWithAck('room:ready', { ready: true }),
  );
  await send(bob, 'room:ready', (s) =>
    s.emitWithAck('room:ready', { ready: true }),
  );
  const result = await over;

  console.log('\n🏁 Classement');
  for (const r of result.ranking) {
    console.log(
      `   ${r.rank}. ${names.get(r.userId)} — ${r.score} pts, ${r.correctCount} bonne(s) réponse(s)`,
    );
  }
  console.log(
    result.winnerId
      ? `🏆 ${names.get(result.winnerId)} gagne (partie n°${result.gameId})`
      : '🤝 Match nul',
  );

  await send(alice, 'room:leave', (s) => s.emitWithAck('room:leave'));
  await send(bob, 'room:leave', (s) => s.emitWithAck('room:leave'));
  alice.disconnect();
  bob.disconnect();
}

main().catch((error: unknown) => fail(String(error)));
