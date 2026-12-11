// Réglages, lancement et fin de partie côté salon (commit 6 de #21).
// Les tests de création / join / leave / ready sont dans rooms.service.spec.ts.
import { RoomsService } from './rooms.service.js';
import { DEFAULT_SETTINGS, type RoomSettings } from '../game/protocol.js';

const alice = { userId: 1, displayName: 'alice', avatarUrl: null };
const bob = { userId: 2, displayName: 'bob', avatarUrl: null };
const carol = { userId: 3, displayName: 'carol', avatarUrl: null };

const HARD_10: RoomSettings = {
  questionCount: 10,
  category: 9,
  difficulty: 'hard',
  secondsPerQuestion: 20,
};

describe('RoomsService — réglages et lancement', () => {
  let rooms: RoomsService;
  let code: string;

  // alice (hôte) et bob dans un salon public de 4
  beforeEach(() => {
    rooms = new RoomsService();
    code = rooms.create(alice, {
      name: 'Quiz',
      maxPlayers: 2,
      isPublic: true,
    }).code;
    rooms.join(bob, code);
  });

  function everyoneReady() {
    rooms.setReady(alice.userId, true);
    rooms.setReady(bob.userId, true);
  }

  describe('create', () => {
    it('donne les réglages par défaut (5 questions, Mix)', () => {
      expect(rooms.getRoomOf(alice.userId)?.settings).toEqual(DEFAULT_SETTINGS);
    });
  });

  describe('updateSettings', () => {
    it('change les réglages et remet tout le monde « non prêt »', () => {
      rooms.setReady(bob.userId, true);
      const room = rooms.updateSettings(alice.userId, HARD_10);
      expect(room.settings).toEqual(HARD_10);
      expect(room.players.every((p) => !p.ready)).toBe(true);
    });

    it("refuse un joueur qui n'est pas l'hôte", () => {
      expect(() => rooms.updateSettings(bob.userId, HARD_10)).toThrow(
        'NOT_HOST',
      );
    });

    it("refuse un joueur qui n'est dans aucun salon", () => {
      expect(() => rooms.updateSettings(carol.userId, HARD_10)).toThrow(
        'INVALID_STATE',
      );
    });

    it('refuse pendant une partie', () => {
      everyoneReady();
      //rooms.start(alice.userId);
      expect(() => rooms.updateSettings(alice.userId, HARD_10)).toThrow(
        'INVALID_STATE',
      );
    });

    it('assertCanEditSettings refuse comme updateSettings, sans rien changer', () => {
      expect(() => rooms.assertCanEditSettings(bob.userId)).toThrow('NOT_HOST');
      expect(() => rooms.assertCanEditSettings(carol.userId)).toThrow(
        'INVALID_STATE',
      );
      rooms.setReady(bob.userId, true);
      expect(() => rooms.assertCanEditSettings(alice.userId)).not.toThrow();
      expect(rooms.getRoomOf(bob.userId)?.players[1].ready).toBe(true);
    });

    it("ne garde pas de lien avec l'objet passé ni avec la copie renvoyée", () => {
      const settings = { ...HARD_10 };
      const room = rooms.updateSettings(alice.userId, settings);
      settings.questionCount = 15;
      room.settings.difficulty = 'easy';
      expect(rooms.getRoomOf(alice.userId)?.settings).toEqual(HARD_10);
    });
  });

  describe('setReady et startByCode', () => {
    it('verrouille en PLAYING et autorise startByCode quand maxPlayers joueurs sont prêts', () => {
      everyoneReady();
      expect(rooms.getRoom(code)?.state).toBe('PLAYING');
      expect(rooms.startByCode(code).state).toBe('PLAYING');
    });

    it("ne démarre pas tant que le nombre souhaité de joueurs (maxPlayers) n'est pas atteint", () => {
      const code4 = rooms.create(carol, {
        name: 'Quiz 4',
        maxPlayers: 4,
        isPublic: true,
      }).code;
      const dave = { userId: 4, displayName: 'dave', avatarUrl: null };
      rooms.join(dave, code4);
      rooms.setReady(carol.userId, true);
      rooms.setReady(dave.userId, true);

      expect(rooms.getRoom(code4)?.state).toBe('LOBBY');
      expect(() => rooms.startByCode(code4)).toThrow('INVALID_STATE');
    });

    it("refuse startByCode si le salon n'existe pas ou n'est pas verrouillé (LOBBY)", () => {
      expect(() => rooms.startByCode('NOPE00')).toThrow('INVALID_STATE');
      rooms.setReady(bob.userId, true);
      expect(() => rooms.startByCode(code)).toThrow('INVALID_STATE');
    });

    it('verrouille le salon : plus de join, plus de ready, hors de la liste publique', () => {
      everyoneReady();
      rooms.startByCode(code);
      expect(() => rooms.join(carol, code)).toThrow('INVALID_STATE');
      expect(() => rooms.setReady(bob.userId, false)).toThrow('INVALID_STATE');
      expect(rooms.listPublic()).toHaveLength(0);
    });
    //
    //it("refuse si quelqu'un n'est pas prêt (hôte compris)", () => {
    //  rooms.setReady(bob.userId, true);
    //  expect(() => rooms.startByCode(code)).toThrow('NOT_ENOUGH_PLAYERS');
    //});
    //
    //it("refuse s'il n'y a qu'un joueur", () => {
    //  rooms.leave(bob.userId);
    //  rooms.setReady(alice.userId, true);
    //  expect(() => rooms.startByCode(code)).toThrow('NOT_ENOUGH_PLAYERS');
    //});

    //it('ne lance pas deux fois', () => {
    //  everyoneReady();
    //  rooms.startByCode(code);
    //  expect(() => rooms.startByCode(code)).toThrow('INVALID_STATE');
    //});
  });

  describe('finish / reopen', () => {
    it('passe la partie en FINISHED, puis le salon revient au LOBBY, tous « non prêt »', () => {
      everyoneReady();
      rooms.startByCode(code);
      expect(rooms.finish(code)?.state).toBe('FINISHED');
      const room = rooms.reopen(code);
      expect(room?.state).toBe('LOBBY');
      expect(room?.players.map((p) => p.ready)).toEqual([false, false]);
      expect(rooms.listPublic()).toHaveLength(1);
    });

    it("finish ne fait rien hors d'une partie", () => {
      expect(rooms.finish(code)).toBeNull();
      expect(rooms.getRoomOf(alice.userId)?.state).toBe('LOBBY');
    });

    it("renvoie null pour un salon qui n'existe plus", () => {
      expect(rooms.finish('NOPE00')).toBeNull();
      expect(rooms.reopen('NOPE00')).toBeNull();
    });
  });
});

describe('RoomsService — présence et rematch', () => {
  let rooms: RoomsService;
  let code: string;

  beforeEach(() => {
    rooms = new RoomsService();
    code = rooms.create(alice, {
      name: 'Quiz',
      maxPlayers: 2,
      isPublic: true,
    }).code;
    rooms.join(bob, code);
  });

  it('un joueur qui crée ou rejoint est connecté', () => {
    expect(rooms.getRoom(code)?.players.map((p) => p.connected)).toEqual([
      true,
      true,
    ]);
  });

  it("setConnected ne renvoie le salon que si l'état change", () => {
    expect(rooms.setConnected(bob.userId, false)?.players[1].connected).toBe(
      false,
    );
    expect(rooms.setConnected(bob.userId, false)).toBeNull();
    expect(rooms.setConnected(carol.userId, false)).toBeNull(); // dans aucun salon
    expect(rooms.setConnected(bob.userId, true)?.players[1].connected).toBe(
      true,
    );
  });

  it('rematch : hôte seulement, après une partie ; retour au LOBBY, tous « non prêt »', () => {
    rooms.setReady(alice.userId, true);
    rooms.setReady(bob.userId, true);
    expect(() => rooms.rematch(alice.userId)).toThrow('INVALID_STATE'); // pas de partie finie
    rooms.startByCode(code);
    rooms.finish(code);
    expect(() => rooms.rematch(bob.userId)).toThrow('NOT_HOST');
    const room = rooms.rematch(alice.userId);
    expect(room.state).toBe('LOBBY');
    expect(room.players.map((p) => p.ready)).toEqual([false, false]);
    expect(room.players.map((p) => p.userId)).toEqual([
      alice.userId,
      bob.userId,
    ]);
  });
});
