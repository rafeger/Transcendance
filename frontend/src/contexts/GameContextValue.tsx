import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { socket } from '../lib/socket';
import { matchName } from '../lib/tournament';
import { achievementText } from '../lib/progression';
import { useToast } from '../components/ui';
import { gameReducer, INITIAL_GAME } from '../lib/gameReducer';
import { GameContext } from './GameContext';
import type { RoomResult } from './RoomContext';
import { useAuth } from './useAuth';
import { useRoom } from './useRoom';
import type {
  ChoiceId,
  CountdownPayload,
  GameOverPayload,
  GameRewardsPayload,
  PlayerDisconnectedPayload,
  PlayerEventPayload,
  PowerKind,
  PowerUse,
  PowerUsedPayload,
  ProgressPayload,
  QuestionPayload,
  RevealPayload,
  YourTurnPayload,
} from '../types/game';

const ANSWER_TIMEOUT_MS = 5_000;

// Écoute les messages de jeu du socket et tient l'état de la partie.
// Placé sous RoomProvider (main.tsx) : il lit le salon et le dernier
// session:sync pour se remettre à jour après un F5.
export function GameProvider({ children }: { children: ReactNode }) {
  const [game, dispatch] = useReducer(gameReducer, INITIAL_GAME);
  const { currentRoom, syncedGame } = useRoom();
  const { showToast } = useToast();
  const { t } = useTranslation();

  // la valeur la plus récente, lisible dans les callbacks sans les recréer
  const gameRef = useRef(game);
  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  // messages du serveur → actions du reducer
  useEffect(() => {
    const now = () => Date.now();
    const onCountdown = (p: CountdownPayload) =>
      dispatch({ type: 'countdown', payload: p, receivedAt: now() });
    const onQuestion = (p: QuestionPayload) =>
      dispatch({ type: 'question', payload: p, receivedAt: now() });
    const onProgress = (p: ProgressPayload) =>
      dispatch({ type: 'progress', payload: p, receivedAt: now() });
    const onReveal = (p: RevealPayload) =>
      dispatch({ type: 'reveal', payload: p, receivedAt: now() });
    const onOver = (p: GameOverPayload) =>
      dispatch({ type: 'over', payload: p, receivedAt: now() });
    const onDisconnected = (p: PlayerDisconnectedPayload) =>
      dispatch({ type: 'disconnected', payload: p, receivedAt: now() });
    const onReconnected = (p: PlayerEventPayload) =>
      dispatch({ type: 'reconnected', payload: p, receivedAt: now() });
    const onForfeit = (p: PlayerEventPayload) =>
      dispatch({ type: 'forfeit', payload: p, receivedAt: now() });
    const onPowerUsed = (p: PowerUsedPayload) =>
      dispatch({ type: 'powerUsed', payload: p, receivedAt: now() });

    socket.on('game:countdown', onCountdown);
    socket.on('question:new', onQuestion);
    socket.on('question:progress', onProgress);
    socket.on('question:reveal', onReveal);
    socket.on('game:over', onOver);
    socket.on('player:disconnected', onDisconnected);
    socket.on('player:reconnected', onReconnected);
    socket.on('player:forfeit', onForfeit);
    socket.on('power:used', onPowerUsed);
    return () => {
      socket.off('game:countdown', onCountdown);
      socket.off('question:new', onQuestion);
      socket.off('question:progress', onProgress);
      socket.off('question:reveal', onReveal);
      socket.off('game:over', onOver);
      socket.off('player:disconnected', onDisconnected);
      socket.off('player:reconnected', onReconnected);
      socket.off('player:forfeit', onForfeit);
      socket.off('power:used', onPowerUsed);
    };
  }, []);

  // tournoi : « à toi de jouer », reçu seulement par les 2 joueurs du duel,
  // affiché où qu'ils soient dans l'app
  useEffect(() => {
    const onYourTurn = (p: YourTurnPayload) => {
      const opponent =
        gameRef.current.players[p.opponentId]?.displayName ?? t('result.your_opponent');
      showToast({
        variant: 'success',
        title: `🏆 ${t('result.your_turn')}`,
        message: t('result.your_turn_msg', {
          round: matchName(p.round, p.position, p.lastRound, t),
          opponent,
        }),
        duration: 8_000,
      });
    };
    socket.on('tournament:your-turn', onYourTurn);
    return () => {
      socket.off('tournament:your-turn', onYourTurn);
    };
  }, [showToast, t]);
  // fin de partie : XP et succès (#45), juste après game:over. Ils vont au
  // podium (état), en toasts pour moi, et le profil / classement sont
  // rechargés : un succès débloqué y apparaît aussitôt
  const { user } = useAuth();
  const myId = user?.id;
  const queryClient = useQueryClient();
  useEffect(() => {
    const onRewards = (payload: GameRewardsPayload) => {
      dispatch({ type: 'rewards', payload });
      for (const key of ['progress', 'stats', 'matches', 'leaderboard']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      const mine = payload.rewards.find((r) => r.userId === myId);
      if (!mine) return;
      for (const achievement of mine.achievements) {
        // le serveur envoie le code du succès : nom et description traduits ici
        const { name, description } = achievementText(t, achievement);
        showToast({
          title: t('rewards_summary.achievement_unlocked'),
          message: `${achievement.icon} ${name} — ${description}`,
          variant: 'success',
          duration: 8_000,
        });
      }
      if (mine.progress.level > mine.previousLevel) {
        showToast({
          title: t('rewards_summary.level_up'),
          message: t('rewards_summary.level_reached', { level: mine.progress.level }),
          variant: 'success',
          duration: 6_000,
        });
      }
    };
    socket.on('game:rewards', onRewards);
    return () => {
      socket.off('game:rewards', onRewards);
    };
  }, [myId, showToast, queryClient, t]);

  // après un session:sync (connexion, F5) : on repart de l'état du serveur
  useEffect(() => {
    if (syncedGame) {
      dispatch({ type: 'snapshot', payload: syncedGame, receivedAt: Date.now() });
    }
  }, [syncedGame]);

  // noms et avatars des joueurs, pour l'affichage (même après leur départ)
  const roomPlayers = currentRoom?.players;
  useEffect(() => {
    if (roomPlayers) dispatch({ type: 'roster', players: roomPlayers });
  }, [roomPlayers]);

  // plus de salon, ou retour au LOBBY (rematch) : plus de partie
  const roomState = currentRoom?.state;
  useEffect(() => {
    if (!roomState || roomState === 'LOBBY') dispatch({ type: 'reset' });
  }, [roomState]);

  async function submitAnswer(choiceId: ChoiceId): Promise<RoomResult> {
    const { phase, question, myAnswer } = gameRef.current;
    if (phase !== 'QUESTION' || !question || myAnswer) {
      return { ok: false, code: 'INVALID_STATE' };
    }
    dispatch({ type: 'answer', choiceId });
    try {
      const answer: RoomResult = await socket
        .timeout(ANSWER_TIMEOUT_MS)
        .emitWithAck('answer:submit', { questionIndex: question.index, choiceId });
      return answer; // refus (TOO_LATE…) : le choix reste verrouillé
    } catch {
      dispatch({ type: 'answerFailed', choiceId });
      return { ok: false, code: 'NO_RESPONSE' };
    }
  }

  // pas « usePower » : un nom en use… serait pris pour un hook par React
  async function activatePower(
    power: PowerKind,
  ): Promise<RoomResult<{ use: PowerUse }>> {
    const { phase, question, myAnswer, myPower } = gameRef.current;
    if (phase !== 'QUESTION' || !question || myAnswer || myPower) {
      return { ok: false, code: 'INVALID_STATE' };
    }
    try {
      const result: RoomResult<{ use: PowerUse }> = await socket
        .timeout(ANSWER_TIMEOUT_MS)
        .emitWithAck('power:use', { questionIndex: question.index, power });
      if (result.ok) {
        dispatch({ type: 'myPower', index: question.index, use: result.use });
      }
      return result;
    } catch {
      return { ok: false, code: 'NO_RESPONSE' };
    }
  }

  return (
    <GameContext.Provider value={{ game, submitAnswer, activatePower }}>
      {children}
    </GameContext.Provider>
  );
}
