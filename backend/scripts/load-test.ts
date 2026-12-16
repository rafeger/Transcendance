// Test de charge : 30 à 50 joueurs simulés jouent en même temps contre le
// backend (sockets + API), puis on vérifie qu'il ne reste aucune donnée
// incohérente en base. Résultats et méthode : docs/load-test.md.
//
// Lancement (conteneurs de dev démarrés avec `make dev`) :
//   make load-test                 40 joueurs
//   make load-test players=50      de 30 à 50 joueurs
//   make load-test keep=1          garde les comptes et parties du test en base
//
// Variables (si lancé à la main dans le conteneur backend) :
//   LT_URL        adresse du backend               (défaut : http://localhost:3000)
//   LT_PLAYERS    nombre de joueurs, 30 à 50        (défaut : 40)
//   LT_KEEP=1     garde les données du test        (défaut : supprimées à la fin)
//   DATABASE_URL  base à contrôler (déjà définie dans le conteneur)
//
// Scénarios, joués en parallèle :
//   1. salons : plusieurs joueurs visent la dernière place de chaque salon
//      au même instant ; un joueur crée deux salons depuis deux onglets ;
//   2. parties : chaque réponse est envoyée deux fois (et trois fois, depuis
//      deux onglets, pour un joueur) ; départs en rafale pendant le lancement
//      d'une partie ; déconnexions en rafale en pleine partie, avec ou sans
//      retour dans les 15 s ;
//   3. amis : demandes croisées (A→B et B→A), demande envoyée trois fois,
//      acceptation contre annulation, double acceptation puis double retrait.
//
// Chaque joueur a sa propre adresse (en-tête X-Forwarded-For) : sans ça, la
// limite de 5 connexions par minute et par adresse (#103) bloquerait le test.
// Ça ne contourne rien en production : nginx ajoute la vraie adresse du
// client à la fin de l'en-tête et le backend (trust proxy 1) ne lit que
// celle-là.
//
// Code de sortie : 0 si tous les contrôles passent, 1 sinon.

import { io, type Socket } from 'socket.io-client';
import { Client } from 'pg';
import type {
  ClientToServerEvents,
  GameOverPayload,
  QuestionPayload,
  RoomSettings,
  RoomState,
  ServerToClientEvents,
} from '../src/game/protocol.js';
import { GAME_GRACE_MS } from '../src/game/protocol.js';
import { XP_RULES } from '../src/progression/progression.js';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type AnyAck =
  ({ ok: true } & Record<string, unknown>) | { ok: false; code: string };

const URL = process.env.LT_URL ?? 'http://localhost:3000';
const PLAYER_COUNT = Math.min(
  Math.max(Number(process.env.LT_PLAYERS ?? 40) || 40, 30),
  50,
);
const KEEP = process.env.LT_KEEP === '1';
const RUN = Date.now().toString(36).slice(-5); // préfixe des comptes : lt<RUN>_<n>
const PASSWORD = 'LoadTest-123';
const ROOM_SIZE = 4;
const SETTINGS: RoomSettings = {
  questionCount: 5,
  category: null,
  difficulty: null,
  secondsPerQuestion: 10,
};
const ACK_TIMEOUT_MS = 8_000;
const GAME_TIMEOUT_MS = 120_000;

// ---------------------------------------------------------------------------
// Petits outils
// ---------------------------------------------------------------------------

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Compteurs « événement → résultat → nombre », affichés dans le rapport. */
const tally = new Map<string, Map<string, number>>();
function count(label: string, outcome: string | number): void {
  const line = tally.get(label) ?? new Map<string, number>();
  line.set(String(outcome), (line.get(String(outcome)) ?? 0) + 1);
  tally.set(label, line);
}

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}
const checks: Check[] = [];
function check(name: string, ok: boolean, detail: string): void {
  checks.push({ name, ok, detail });
}

// ---------------------------------------------------------------------------
// Joueurs : comptes, API, sockets
// ---------------------------------------------------------------------------

interface AnswerLog {
  /** acks des envois simultanés d'une même réponse */
  acks: AnyAck[];
}

interface Player {
  name: string;
  email: string;
  ip: string;
  cookie: string;
  id: number;
  socket: GameSocket | null;
  /** clé « gameCode:index de la question » → accusés reçus */
  answers: Map<string, AnswerLog>;
  /** perdu sa connexion au moins une fois pendant une partie */
  dropped: boolean;
}

interface HttpResult {
  status: number;
  body: Record<string, unknown> | null;
}

/** Appel à l'API au nom d'un joueur (son cookie, son adresse). */
async function api(
  player: Player,
  method: string,
  path: string,
  label: string,
  body?: object,
): Promise<HttpResult> {
  const headers: Record<string, string> = { 'x-forwarded-for': player.ip };
  if (body) headers['content-type'] = 'application/json';
  if (player.cookie) headers.cookie = player.cookie;
  try {
    const res = await fetch(`${URL}/api${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    count(label, res.status);
    if (path === '/auth/login') {
      const cookie = res.headers
        .getSetCookie()
        .find((c) => c.startsWith('access_token='));
      if (cookie) player.cookie = cookie.split(';')[0];
    }
    const text = await res.text();
    let json: Record<string, unknown> | null = null;
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
    return { status: res.status, body: json };
  } catch (error) {
    count(label, 'NETWORK_ERROR');
    return { status: 0, body: { error: String(error) } };
  }
}

function connect(player: Player): Promise<GameSocket> {
  const socket: GameSocket = io(URL, {
    transports: ['websocket'],
    extraHeaders: { cookie: player.cookie, 'x-forwarded-for': player.ip },
    reconnection: false,
    forceNew: true,
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${player.name} : pas de session:ready`)),
      10_000,
    );
    socket.once('session:ready', ({ userId }) => {
      clearTimeout(timer);
      player.id = userId;
      resolve(socket);
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(new Error(`${player.name} : ${err.message}`));
    });
  });
}

/** Envoie un événement et attend l'accusé (ACK_TIMEOUT si rien ne revient). */
async function call(
  socket: GameSocket,
  label: string,
  emit: (s: GameSocket) => Promise<unknown>,
): Promise<AnyAck> {
  try {
    const res = (await emit(socket.timeout(ACK_TIMEOUT_MS))) as AnyAck;
    count(label, res.ok ? 'ok' : res.code);
    return res;
  } catch {
    count(label, 'ACK_TIMEOUT');
    return { ok: false, code: 'ACK_TIMEOUT' };
  }
}

async function createPlayers(): Promise<Player[]> {
  const players: Player[] = Array.from({ length: PLAYER_COUNT }, (_, n) => ({
    name: `lt${RUN}_${n}`,
    email: `lt${RUN}_${n}@load.test`,
    ip: `10.77.${Math.floor(n / 250)}.${(n % 250) + 1}`,
    cookie: '',
    id: 0,
    socket: null,
    answers: new Map(),
    dropped: false,
  }));
  await Promise.all(
    players.map(async (p) => {
      const reg = await api(
        p,
        'POST',
        '/auth/register',
        'POST /auth/register',
        {
          email: p.email,
          userName: p.name,
          password: PASSWORD,
        },
      );
      if (reg.status >= 300) {
        throw new Error(`inscription ${p.name} : HTTP ${reg.status}`);
      }
      const login = await api(p, 'POST', '/auth/login', 'POST /auth/login', {
        email: p.email,
        password: PASSWORD,
      });
      if (login.status !== 200 || !p.cookie) {
        throw new Error(`connexion ${p.name} : HTTP ${login.status}`);
      }
      p.socket = await connect(p);
    }),
  );
  return players;
}

// ---------------------------------------------------------------------------
// Scénario 1 : salons, dernière place
// ---------------------------------------------------------------------------

type GameScenario =
  | 'abort-all' // lancement : tout le monde part pendant la préparation
  | 'abort-to-one' // lancement : il ne reste qu'un joueur
  | 'abort-partial' // lancement : 2 joueurs partent, la partie se joue à 2
  | 'burst-reconnect' // en partie : 3 déconnexions, 2 reviennent dans les 15 s
  | 'burst-all' // en partie : tout le salon se déconnecte et ne revient pas
  | 'normal'; // réponses en double, un joueur sur deux onglets

const SCENARIOS: GameScenario[] = [
  'abort-all',
  'abort-to-one',
  'abort-partial',
  'burst-reconnect',
  'burst-all',
];

interface RoomRun {
  code: string;
  scenario: GameScenario;
  members: Player[];
  /** joueurs encore dans le salon au départ de la partie */
  inGame: Player[];
  launchAck: AnyAck | null;
  gameOver: GameOverPayload | null;
  rewarded: boolean;
}

async function roomsPhase(players: Player[]): Promise<RoomRun[]> {
  const roomCount = Math.floor((players.length - 4) / ROOM_SIZE);
  const hosts = players.slice(0, roomCount);
  const rooms: RoomRun[] = [];

  const created = await Promise.all(
    hosts.map((host, k) =>
      call(host.socket!, 'room:create', (s) =>
        s.emitWithAck('room:create', {
          name: `Charge ${RUN} #${k}`,
          maxPlayers: ROOM_SIZE,
          isPublic: true,
          settings: SETTINGS,
        }),
      ),
    ),
  );
  created.forEach((ack, k) => {
    if (!ack.ok) throw new Error(`room:create refusé : ${JSON.stringify(ack)}`);
    const room = ack.room as RoomState;
    rooms.push({
      code: room.code,
      scenario: SCENARIOS[k] ?? 'normal',
      members: [hosts[k]],
      inGame: [],
      launchAck: null,
      gameOver: null,
      rewarded: false,
    });
  });

  // chaque salon est rempli jusqu'à l'avant-dernière place
  const fillers = players.slice(
    roomCount,
    roomCount + roomCount * (ROOM_SIZE - 2),
  );
  await Promise.all(
    fillers.map(async (p, k) => {
      const room = rooms[k % roomCount];
      const ack = await call(p.socket!, 'room:join', (s) =>
        s.emitWithAck('room:join', { roomCode: room.code }),
      );
      if (!ack.ok) throw new Error(`room:join refusé : ${JSON.stringify(ack)}`);
      room.members.push(p);
    }),
  );

  // tous les autres visent les dernières places, dans tous les salons à la fois
  const contenders = players.slice(roomCount + fillers.length);
  const wins = new Map<Player, string[]>();
  const refusals = new Map<string, number>();
  await Promise.all(
    contenders.flatMap((p) =>
      shuffle(rooms).map(async (room) => {
        const ack = await call(p.socket!, 'room:join (dernière place)', (s) =>
          s.emitWithAck('room:join', { roomCode: room.code }),
        );
        if (ack.ok) {
          wins.set(p, [...(wins.get(p) ?? []), room.code]);
          room.members.push(p);
        } else {
          refusals.set(ack.code, (refusals.get(ack.code) ?? 0) + 1);
        }
      }),
    ),
  );
  const seatsWon = [...wins.values()].flat();
  const overfull = rooms.filter((r) => r.members.length > ROOM_SIZE);
  const doubleSeat = [...wins.entries()].filter(
    ([, codes]) => codes.length > 1,
  );
  const unexpected = [...refusals.keys()].filter(
    (code) => !['ROOM_FULL', 'ALREADY_IN_ROOM'].includes(code),
  );
  check(
    'Dernière place : un seul gagnant par salon',
    seatsWon.length === rooms.length &&
      overfull.length === 0 &&
      doubleSeat.length === 0 &&
      unexpected.length === 0,
    `${contenders.length} joueurs × ${rooms.length} salons = ${
      contenders.length * rooms.length
    } demandes simultanées pour ${rooms.length} places : ${seatsWon.length} acceptées, refus ${JSON.stringify(
      Object.fromEntries(refusals),
    )}`,
  );

  // création en double depuis deux onglets (deux sockets du même compte)
  const seatless = contenders.filter((p) => !wins.has(p));
  const twin = seatless[0];
  if (twin) {
    const tab2 = await connect(twin);
    const acks = await Promise.all(
      [twin.socket!, tab2].map((s) =>
        call(s, 'room:create (deux onglets)', (x) =>
          x.emitWithAck('room:create', {
            name: `Double ${RUN}`,
            maxPlayers: 2,
            isPublic: false,
            settings: SETTINGS,
          }),
        ),
      ),
    );
    const okCount = acks.filter((a) => a.ok).length;
    check(
      'Création en double (deux onglets) : un seul salon',
      okCount === 1 && acks.some((a) => !a.ok && a.code === 'ALREADY_IN_ROOM'),
      `accusés : ${acks.map((a) => (a.ok ? 'ok' : a.code)).join(', ')}`,
    );
    await call(twin.socket!, 'room:leave', (s) => s.emitWithAck('room:leave'));
    tab2.disconnect();
  }
  return rooms;
}

// ---------------------------------------------------------------------------
// Scénario 2 : parties
// ---------------------------------------------------------------------------

/** Répond à chaque question, `copies` fois en même temps. */
function answerEverything(
  player: Player,
  socket: GameSocket,
  room: RoomRun,
  copies: number,
): void {
  socket.on('question:new', (q: QuestionPayload) => {
    const key = `${room.code}:${q.index}`;
    const log = player.answers.get(key) ?? { acks: [] };
    player.answers.set(key, log);
    const choice = q.choices[Math.floor(Math.random() * q.choices.length)];
    for (let c = 0; c < copies; c++) {
      void call(socket, 'answer:submit', (s) =>
        s.emitWithAck('answer:submit', {
          questionIndex: q.index,
          choiceId: choice.id,
        }),
      ).then((ack) => log.acks.push(ack));
    }
  });
}

/** Attend game:over puis game:rewards (résultats enregistrés en base). */
function waitGameOver(room: RoomRun, socket: GameSocket): Promise<void> {
  return new Promise((resolve) => {
    let timer = setTimeout(resolve, GAME_TIMEOUT_MS);
    socket.on('game:over', (payload) => {
      room.gameOver = payload;
      clearTimeout(timer);
      timer = setTimeout(resolve, 5_000); // pas de game:rewards : rien d'enregistré
    });
    socket.on('game:rewards', () => {
      room.rewarded = true;
      clearTimeout(timer);
      resolve();
    });
  });
}

/** Résout quand le salon passe en PLAYING (ou au bout de 10 s). */
function locked(socket: GameSocket): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, 10_000);
    function done(): void {
      clearTimeout(timer);
      socket.off('room:state', onState);
      resolve();
    }
    function onState(room: RoomState): void {
      if (room.state === 'PLAYING') done();
    }
    socket.on('room:state', onState);
  });
}

async function readyAll(players: Player[]): Promise<void> {
  await Promise.all(
    players.map((p) =>
      call(p.socket!, 'room:ready', (s) =>
        s.emitWithAck('room:ready', { ready: true }),
      ),
    ),
  );
}

/** Joueurs qui quittent le salon pendant la préparation de la partie. */
function leaversOf(room: RoomRun): Player[] {
  switch (room.scenario) {
    case 'abort-all':
      return room.members;
    case 'abort-to-one':
      return room.members.slice(0, -1);
    case 'abort-partial':
      return room.members.slice(0, 2);
    default:
      return [];
  }
}

/**
 * Tous prêts sauf le dernier ; son « prêt » lance la préparation de la
 * partie (salon verrouillé en PLAYING, écritures en base) et, dès qu'ils
 * voient le salon verrouillé, les `leavers` le quittent.
 */
async function launchWhileLeaving(
  room: RoomRun,
  leavers: Player[],
): Promise<void> {
  const last = room.members[room.members.length - 1];
  await readyAll(room.members.slice(0, -1));
  const leaving = leavers.map(async (p) => {
    await locked(p.socket!);
    return call(p.socket!, 'room:leave', (s) => s.emitWithAck('room:leave'));
  });
  room.launchAck = await call(last.socket!, 'room:ready (lancement)', (s) =>
    s.emitWithAck('room:ready', { ready: true }),
  );
  await Promise.all(leaving);
}

async function playRoom(room: RoomRun): Promise<void> {
  const [first, second] = room.members;
  const last = room.members[room.members.length - 1];
  const leavers = leaversOf(room);
  room.inGame = room.members.filter((p) => !leavers.includes(p));
  if (room.inGame.length < 2) {
    // abort-all, abort-to-one : la partie ne peut pas se jouer
    await launchWhileLeaving(room, leavers);
    return;
  }

  for (const p of room.inGame) answerEverything(p, p.socket!, room, 2);
  if (room.scenario === 'normal') {
    // un joueur a un deuxième onglet ouvert, qui répond lui aussi
    const tab2 = await connect(second);
    answerEverything(second, tab2, room, 1);
    setTimeout(() => tab2.disconnect(), GAME_TIMEOUT_MS).unref();
    tab2.on('game:over', () => tab2.disconnect());
  }

  if (room.scenario === 'burst-reconnect' || room.scenario === 'burst-all') {
    // juste après la première question, une partie du salon (ou tout le
    // salon) perd sa connexion au même instant ; deux reviennent 2 s après
    const victims =
      room.scenario === 'burst-all' ? room.members : room.members.slice(1);
    const comeBack = room.scenario === 'burst-all' ? [] : victims.slice(0, 2);
    first.socket!.once('question:new', () => {
      setTimeout(() => {
        for (const v of victims) {
          v.dropped = true;
          v.socket!.disconnect();
        }
        setTimeout(() => {
          for (const v of comeBack) {
            void connect(v).then((socket) => {
              v.socket = socket;
              answerEverything(v, socket, room, 2);
            });
          }
        }, 2_000);
      }, 300);
    });
  }

  // game:over est attendu chez un joueur qui reste connecté jusqu'au bout
  const over =
    room.scenario === 'burst-all'
      ? sleep(GAME_GRACE_MS + 3_000) // plus personne pour le recevoir
      : waitGameOver(room, (leavers.includes(first) ? last : first).socket!);
  if (leavers.length > 0) {
    await launchWhileLeaving(room, leavers); // abort-partial
  } else {
    await readyAll(room.members);
  }
  await over;
}

// ---------------------------------------------------------------------------
// Scénario 3 : amis
// ---------------------------------------------------------------------------

type FriendScenario =
  'crossed' | 'duplicate' | 'accept-vs-cancel' | 'double-accept-remove';

interface PairRun {
  a: Player;
  b: Player;
  scenario: FriendScenario;
  statuses: Record<string, number[]>;
}

const send = (from: Player, to: Player) =>
  api(from, 'POST', '/friends/requests', 'POST /friends/requests', {
    friendId: to.id,
  });

async function friendsPhase(players: Player[]): Promise<PairRun[]> {
  const order: FriendScenario[] = [
    'crossed',
    'duplicate',
    'accept-vs-cancel',
    'double-accept-remove',
  ];
  const shuffled = shuffle(players);
  const pairs: PairRun[] = [];
  for (let k = 0; k + 1 < shuffled.length; k += 2) {
    pairs.push({
      a: shuffled[k],
      b: shuffled[k + 1],
      scenario: order[pairs.length % order.length],
      statuses: {},
    });
  }

  await Promise.all(
    pairs.map(async (pair) => {
      const { a, b } = pair;
      const st = pair.statuses;
      switch (pair.scenario) {
        case 'crossed': {
          const res = await Promise.all([send(a, b), send(b, a)]);
          st.send = res.map((r) => r.status);
          break;
        }
        case 'duplicate': {
          const res = await Promise.all([send(a, b), send(a, b), send(a, b)]);
          st.send = res.map((r) => r.status);
          break;
        }
        case 'accept-vs-cancel': {
          const req = await send(a, b);
          st.send = [req.status];
          const id = Number(req.body?.id);
          const [accept, cancel] = await Promise.all([
            api(
              b,
              'PATCH',
              `/friends/requests/${id}/accept`,
              'PATCH /friends/requests/:id/accept',
            ),
            api(
              a,
              'DELETE',
              `/friends/requests/${id}`,
              'DELETE /friends/requests/:id',
            ),
          ]);
          st.accept = [accept.status];
          st.cancel = [cancel.status];
          break;
        }
        case 'double-accept-remove': {
          const req = await send(a, b);
          st.send = [req.status];
          const id = Number(req.body?.id);
          const accepts = await Promise.all([
            api(
              b,
              'PATCH',
              `/friends/requests/${id}/accept`,
              'PATCH /friends/requests/:id/accept',
            ),
            api(
              b,
              'PATCH',
              `/friends/requests/${id}/accept`,
              'PATCH /friends/requests/:id/accept',
            ),
          ]);
          st.accept = accepts.map((r) => r.status);
          const removes = await Promise.all([
            api(a, 'DELETE', `/friends/${b.id}`, 'DELETE /friends/:friendId'),
            api(b, 'DELETE', `/friends/${a.id}`, 'DELETE /friends/:friendId'),
          ]);
          st.remove = removes.map((r) => r.status);
          break;
        }
      }
    }),
  );
  return pairs;
}

// ---------------------------------------------------------------------------
// Contrôles en base
// ---------------------------------------------------------------------------

const isOk = (status: number) => status >= 200 && status < 300;
const okCount = (statuses: number[] = []) => statuses.filter(isOk).length;

async function verify(
  db: Client,
  players: Player[],
  rooms: RoomRun[],
  pairs: PairRun[],
  since: Date,
  codes: string[],
): Promise<void> {
  const ids = players.map((p) => p.id);
  // Prisma écrit les dates en UTC dans des colonnes sans fuseau horaire :
  // la borne est convertie en UTC quel que soit le fuseau de la session
  const games = await db.query<{
    id: number;
    title: string;
    status: string;
    endedAt: Date | null;
    mode: string;
    players: number;
    questions: number;
    unranked: number;
  }>(
    `SELECT g.id, g.title, g.status::text AS status, g."endedAt", g.mode::text AS mode,
            (SELECT count(*)::int FROM "GamePlayer" gp WHERE gp."gameId" = g.id) AS players,
            (SELECT count(*)::int FROM "GameQuestion" gq WHERE gq."gameId" = g.id) AS questions,
            (SELECT count(*)::int FROM "GamePlayer" gp WHERE gp."gameId" = g.id AND gp.rank IS NULL) AS unranked
       FROM "Game" g
      WHERE g.title = ANY($1::text[])
        AND g."startedAt" >= ($2::timestamptz AT TIME ZONE 'UTC')
      ORDER BY g.id`,
    [codes, since.toISOString()],
  );
  const byStatus = (s: string) => games.rows.filter((g) => g.status === s);
  const open = byStatus('IN_PROGRESS');
  check(
    'Aucune partie restée IN_PROGRESS',
    open.length === 0,
    `${games.rows.length} parties : ${byStatus('FINISHED').length} FINISHED, ${
      byStatus('CANCELLED').length
    } CANCELLED, ${open.length} IN_PROGRESS${
      open.length ? ` (ids ${open.map((g) => g.id).join(', ')})` : ''
    }`,
  );
  const badFinished = byStatus('FINISHED').filter(
    (g) =>
      !g.endedAt ||
      g.players === 0 ||
      g.unranked > 0 ||
      g.mode !== (g.players === 2 ? 'DUEL' : 'MULTIPLAYER'),
  );
  check(
    'Parties FINISHED complètes (fin, joueurs, rangs, mode)',
    badFinished.length === 0,
    badFinished.length
      ? `ids ${badFinished.map((g) => g.id).join(', ')}`
      : 'ok',
  );
  const badCancelled = byStatus('CANCELLED').filter(
    (g) => !g.endedAt || g.players > 0,
  );
  check(
    'Parties CANCELLED sans résultats',
    badCancelled.length === 0,
    badCancelled.length
      ? `ids ${badCancelled.map((g) => g.id).join(', ')}`
      : 'ok',
  );

  const lines = await db.query<{
    gameId: number;
    userId: number;
    answeredCount: number;
    correctCount: number;
    score: number;
    questions: number;
  }>(
    `SELECT gp."gameId", gp."userId", gp."answeredCount", gp."correctCount", gp.score,
            (SELECT count(*)::int FROM "GameQuestion" gq WHERE gq."gameId" = gp."gameId") AS questions
       FROM "GamePlayer" gp WHERE gp."userId" = ANY($1::int[])`,
    [ids],
  );
  const impossible = lines.rows.filter(
    (l) =>
      l.correctCount > l.answeredCount ||
      l.answeredCount > l.questions ||
      l.score < 0,
  );
  check(
    'Réponses comptées ≤ questions posées',
    impossible.length === 0,
    `${lines.rows.length} lignes GamePlayer${
      impossible.length ? `, incohérentes : ${JSON.stringify(impossible)}` : ''
    }`,
  );

  // réponses envoyées en double : une seule acceptée, et c'est elle qu'on
  // retrouve en base (joueurs restés connectés du début à la fin)
  let doubled = 0;
  const twice: string[] = [];
  for (const p of players) {
    for (const [key, log] of p.answers) {
      if (log.acks.length >= 2) doubled++;
      if (log.acks.filter((a) => a.ok).length > 1)
        twice.push(`${p.name}@${key}`);
    }
  }
  const mismatches: string[] = [];
  for (const room of rooms) {
    if (!room.gameOver) continue;
    for (const p of room.inGame) {
      if (p.dropped) continue;
      const accepted = [...p.answers.entries()].filter(
        ([key, log]) =>
          key.startsWith(`${room.code}:`) && log.acks.some((a) => a.ok),
      ).length;
      const line = lines.rows.find(
        (l) => l.gameId === room.gameOver!.gameId && l.userId === p.id,
      );
      if (!line || line.answeredCount !== accepted) {
        mismatches.push(
          `${p.name} : base ${line?.answeredCount ?? '∅'} / acceptées ${accepted}`,
        );
      }
    }
  }
  check(
    'Réponses en double : une seule acceptée',
    twice.length === 0 && doubled > 0,
    `${doubled} questions répondues 2 ou 3 fois en même temps, ${twice.length} acceptées plusieurs fois`,
  );
  check(
    'answeredCount en base = réponses acceptées',
    mismatches.length === 0,
    mismatches.length ? mismatches.join(' ; ') : 'ok',
  );

  // cumuls du profil = somme des parties (gamesPlayed, totalScore, XP)
  const totals = await db.query<{
    id: number;
    userName: string;
    gamesPlayed: number;
    totalScore: number;
    xp: number;
    games: number;
    score: number;
    xpFromGames: number;
  }>(
    `SELECT u.id, u."userName", u."gamesPlayed", u."totalScore", u.xp,
            count(gp.id)::int AS games,
            coalesce(sum(gp.score), 0)::int AS score,
            coalesce(sum(
              CASE WHEN gp.forfeit THEN 0 ELSE $2::int END
              + gp."correctCount" * $3::int
              + CASE WHEN gp.rank = 1 AND NOT gp.forfeit
                      AND (SELECT count(*) FROM "GamePlayer" w
                            WHERE w."gameId" = gp."gameId" AND w.rank = 1) = 1
                     THEN $4::int ELSE 0 END
            ), 0)::int AS "xpFromGames"
       FROM "User" u LEFT JOIN "GamePlayer" gp ON gp."userId" = u.id
      WHERE u.id = ANY($1::int[])
      GROUP BY u.id`,
    [ids, XP_RULES.participation, XP_RULES.perCorrectAnswer, XP_RULES.victory],
  );
  const drift = totals.rows.filter(
    (u) =>
      u.gamesPlayed !== u.games ||
      u.totalScore !== u.score ||
      u.xp !== u.xpFromGames,
  );
  check(
    'Profils : parties, score et XP = somme des parties',
    drift.length === 0,
    `${totals.rows.length} joueurs${drift.length ? `, écarts : ${JSON.stringify(drift)}` : ''}`,
  );
  const orphans = await db.query<{ userId: number; code: string }>(
    `SELECT ua."userId", ua.code FROM "UserAchievement" ua
      WHERE ua."userId" = ANY($1::int[]) AND ua."gameId" IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM "GamePlayer" gp
                         WHERE gp."gameId" = ua."gameId" AND gp."userId" = ua."userId")`,
    [ids],
  );
  check(
    'Succès rattachés à une partie jouée',
    orphans.rows.length === 0,
    orphans.rows.length ? JSON.stringify(orphans.rows) : 'ok',
  );

  // amis
  const friendships = await db.query<{
    userId: number;
    friendId: number;
    status: string;
  }>(
    `SELECT "userId", "friendId", status::text AS status FROM "Friendship"
      WHERE "userId" = ANY($1::int[]) OR "friendId" = ANY($1::int[])`,
    [ids],
  );
  const rowsOf = (pair: PairRun) =>
    friendships.rows.filter(
      (f) =>
        (f.userId === pair.a.id && f.friendId === pair.b.id) ||
        (f.userId === pair.b.id && f.friendId === pair.a.id),
    );
  const problems: Record<FriendScenario, string[]> = {
    crossed: [],
    duplicate: [],
    'accept-vs-cancel': [],
    'double-accept-remove': [],
  };
  for (const pair of pairs) {
    const rows = rowsOf(pair);
    const st = pair.statuses;
    const label = `${pair.a.name}/${pair.b.name} ${JSON.stringify(st)} → ${rows.length} ligne(s)`;
    // le perdant d'une course reçoit une erreur 4xx, jamais une 500
    let ok = Object.values(st)
      .flat()
      .every((status) => status > 0 && status < 500);
    switch (pair.scenario) {
      case 'crossed':
      case 'duplicate':
        ok &&=
          rows.length === 1 &&
          rows[0].status === 'PENDING' &&
          okCount(st.send) === 1 &&
          st.send.every((status) => isOk(status) || status === 409);
        break;
      case 'accept-vs-cancel': {
        const accepted = isOk(st.accept[0]);
        const cancelled = isOk(st.cancel[0]);
        ok &&=
          accepted !== cancelled &&
          (accepted
            ? rows.length === 1 && rows[0].status === 'ACCEPTED'
            : rows.length === 0);
        break;
      }
      case 'double-accept-remove':
        ok &&=
          okCount(st.accept) === 1 &&
          okCount(st.remove) === 1 &&
          rows.length === 0;
        break;
    }
    if (!ok) problems[pair.scenario].push(label);
  }
  const titles: Record<FriendScenario, string> = {
    crossed: 'Amis : demandes croisées A→B / B→A',
    duplicate: 'Amis : même demande envoyée 3 fois',
    'accept-vs-cancel': 'Amis : acceptation contre annulation',
    'double-accept-remove': 'Amis : double acceptation puis double retrait',
  };
  for (const scenario of Object.keys(titles) as FriendScenario[]) {
    const total = pairs.filter((p) => p.scenario === scenario).length;
    check(
      titles[scenario],
      problems[scenario].length === 0,
      problems[scenario].length
        ? `${problems[scenario].length}/${total} paires en défaut : ${problems[scenario].join(' ; ')}`
        : `${total} paires, toutes cohérentes`,
    );
  }
  const both = await db.query<{ a: number; b: number }>(
    `SELECT f1."userId" AS a, f1."friendId" AS b FROM "Friendship" f1
       JOIN "Friendship" f2 ON f2."userId" = f1."friendId" AND f2."friendId" = f1."userId"
      WHERE f1."userId" < f1."friendId"`,
  );
  const self = await db.query(
    `SELECT id FROM "Friendship" WHERE "userId" = "friendId"`,
  );
  check(
    'Amis (toute la base) : pas de paire dans les deux sens ni d’auto-amitié',
    both.rows.length === 0 && self.rows.length === 0,
    `${both.rows.length} paire(s) en double${
      both.rows.length
        ? ` (utilisateurs ${both.rows.map((r) => `${r.a}↔${r.b}`).join(', ')})`
        : ''
    }, ${self.rows.length} auto-amitié(s)`,
  );

  // aucune erreur serveur, ni HTTP ni socket
  const errors: string[] = [];
  for (const [label, outcomes] of tally) {
    for (const [outcome, n] of outcomes) {
      if (
        /^5\d\d$/.test(outcome) ||
        outcome === 'INTERNAL_ERROR' ||
        outcome === 'NETWORK_ERROR'
      ) {
        errors.push(`${label} → ${outcome} ×${n}`);
      }
    }
  }
  check(
    'Aucune erreur serveur (HTTP 5xx, INTERNAL_ERROR)',
    errors.length === 0,
    errors.length ? errors.join(' ; ') : 'ok',
  );
}

async function cleanup(
  db: Client,
  since: Date,
  codes: string[],
): Promise<void> {
  await db.query(
    `DELETE FROM "Game" WHERE title = ANY($1::text[])
        AND "startedAt" >= ($2::timestamptz AT TIME ZONE 'UTC')`,
    [codes, since.toISOString()],
  );
  await db.query(`DELETE FROM "User" WHERE "userName" LIKE $1`, [
    `lt${RUN}\\_%`,
  ]);
}

// ---------------------------------------------------------------------------

function report(rooms: RoomRun[], seconds: number): void {
  console.log(`\n📊 Accusés et réponses HTTP`);
  for (const [label, outcomes] of [...tally.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const parts = [...outcomes.entries()].map(([o, n]) => `${o} ×${n}`);
    console.log(`   ${label.padEnd(36)} ${parts.join(', ')}`);
  }
  console.log(`\n🏠 Salons`);
  for (const room of rooms) {
    const outcome = [
      room.launchAck &&
        `lancement → ${room.launchAck.ok ? 'ok' : room.launchAck.code}`,
      room.gameOver &&
        `partie ${room.gameOver.gameId} terminée à ${room.gameOver.ranking.length}${
          room.rewarded ? ', enregistrée' : ''
        }`,
      !room.launchAck && !room.gameOver && 'pas de game:over reçu',
    ]
      .filter(Boolean)
      .join(', ');
    console.log(`   ${room.code}  ${room.scenario.padEnd(16)} ${outcome}`);
  }
  console.log(`\n🔎 Contrôles (${seconds.toFixed(1)} s)`);
  for (const c of checks) {
    console.log(`   ${c.ok ? '✅' : '❌'} ${c.name}\n      ${c.detail}`);
  }
}

async function main(): Promise<void> {
  const started = Date.now();
  const since = new Date(started - 1_000);
  console.log(
    `🚦 Test de charge sur ${URL} : ${PLAYER_COUNT} joueurs (préfixe lt${RUN}_)`,
  );
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const players = await createPlayers();
  console.log(`👥 ${players.length} comptes créés et connectés`);

  const rooms = await roomsPhase(players);
  console.log(
    `🏠 ${rooms.length} salons pleins, parties et demandes d'amis en cours…`,
  );
  const [, pairs] = await Promise.all([
    Promise.all(rooms.map(playRoom)),
    friendsPhase(players),
  ]);

  // fin : tout le monde quitte, puis on laisse au serveur le temps des
  // délais de grâce (forfaits) et des écritures en base
  await Promise.all(
    players
      .filter((p) => p.socket?.connected)
      .map((p) =>
        call(p.socket!, 'room:leave', (s) => s.emitWithAck('room:leave')),
      ),
  );
  for (const p of players) p.socket?.disconnect();
  await sleep(2_000);

  const codes = rooms.map((r) => r.code);
  await verify(db, players, rooms, pairs, since, codes);
  report(rooms, (Date.now() - started) / 1000);

  if (KEEP) {
    console.log(
      `\n💾 Données gardées (LT_KEEP=1) : comptes lt${RUN}_*, salons ${codes.join(' ')}`,
    );
  } else {
    await cleanup(db, since, codes);
    console.log(`\n🧹 Comptes et parties du test supprimés`);
  }
  await db.end();
  const failed = checks.filter((c) => !c.ok).length;
  console.log(
    failed
      ? `\n❌ ${failed} contrôle(s) en échec`
      : `\n✅ Aucune donnée incohérente`,
  );
  process.exit(failed ? 1 : 0);
}

main().catch((error: unknown) => {
  console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
