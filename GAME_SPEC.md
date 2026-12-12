# Spécification du jeu — règles du quiz & protocole temps réel

> Issues #7 (spécification), #20 (salons), #21 (moteur), #23 (écran de jeu), #29 (personnalisation : temps par question, pouvoirs), #101 (tournoi, §4)
> Statut : **v2** — alignée sur le code de la branche 21 (salons d'Andrea, #20, inclus).
> **Le serveur fait autorité.** Le client affiche, le serveur décide (timer, score, bonne réponse).

Dans les tableaux, la colonne **Statut** indique ce qui existe déjà :
**fait** = présent sur la branche 21 · **commit N** = prévu, avec son numéro dans le découpage #21/#23.

## 0. Changements depuis la v1

- **Transport** : socket.io (déjà en place) au lieu d'un WebSocket brut sur `/ws/game`.
- **Réponses aux requêtes** : accusés de réception socket.io (`{ ok, code }`) au lieu de `reqId`, `answer:ack` et `error`.
- **Authentification** : refus au handshake avec `connect_error` (`UNAUTHORIZED`) au lieu du code de fermeture `4001`.
- **Plusieurs onglets** autorisés pour un même joueur (au lieu de « la nouvelle connexion remplace l'ancienne », code `4002`).
- **Questions** : tirées de notre base (5 296 questions OpenTDB importées par #16), plus d'appel à OpenTDB pendant une partie.
- **Réglages** : 2 à 6 joueurs ; le réglage « type de question » est retiré en v1 ; plus de boosts (remplacés par les pouvoirs du §1.7).
- **Règles ajoutées** : départage, tolérance de latence (300 ms), rematch dans le même salon, grâce de 5 s dans le lobby.
- **Persistance** : sur les tables existantes `Game` / `GamePlayer`, avec un `Game` créé dès le lancement.
- **Salons** : nom et salon public / privé (liste des salons publics) ajoutés par #20.

---

## 1. Règles du quiz

### 1.1 Format d'une partie

| Paramètre                  | Valeur par défaut | Choix possibles                            | Fixé à               |
| -------------------------- | ----------------- | ------------------------------------------ | -------------------- |
| Joueurs max                | 4                 | 2 à 6                                      | la création du salon |
| Nombre de questions        | 5                 | 5 / 10 / 15                                | le lancement         |
| Catégorie                  | Mix (`null`)      | une catégorie OpenTDB (`opentdbId`) ou Mix | le lancement         |
| Difficulté                 | Mix (`null`)      | `easy` / `medium` / `hard` ou Mix          | le lancement         |
| Temps par question         | 15 s              | 10 / 15 / 20 / 30 s                        | le lancement         |
| Tolérance de latence       | 300 ms            | fixe                                       | —                    |
| Temps de révélation        | 4 s               | fixe                                       | —                    |
| Compte à rebours de départ | 3 s               | fixe                                       | —                    |

L'hôte (créateur du salon) choisit les paramètres dans le `LOBBY`. Ils sont figés au lancement.
Les types de questions (QCM à 4 choix, Vrai / Faux) sont mélangés : le réglage « type » de la v1 est retiré, faute de colonne pour le filtrer dans `Game`.

### 1.2 Déroulement

1. Un joueur crée un salon (il en devient l'hôte), en choisissant s'il le veut les réglages de la partie dès la création ; les autres le rejoignent par son code ou depuis la liste des salons publics.
2. Chaque joueur, hôte compris, se déclare prêt. La partie se lance **toute seule** quand le salon est **plein** (`maxPlayers`, 2 à 6) et que **tous** sont prêts (#35).
3. Au lancement, le serveur crée la partie en base et tire les questions **avant** le compte à rebours. S'il n'y en a pas assez, le lancement est refusé (`QUESTIONS_UNAVAILABLE`) et le salon reste dans le `LOBBY`.
4. Compte à rebours de 3 s.
5. Pour chaque question :
   - tous les joueurs voient la même question au même moment ;
   - chacun envoie **une seule** réponse, définitive ;
   - la question se termine quand **tous les joueurs connectés ont répondu** ou quand le **timer expire** ; sans réponse, c'est 0 point.
6. Révélation (4 s) : bonne réponse, réponse de chaque joueur, points gagnés, classement.
7. Après la dernière question : écran de fin, résultats enregistrés en base.
8. L'hôte peut relancer une partie dans le même salon (**rematch**) : retour au `LOBBY`, mêmes joueurs, tout le monde « non prêt ».

### 1.3 Barème

Une mauvaise réponse ou une absence de réponse rapporte **0 point** (pas de points négatifs).

Une bonne réponse rapporte :

```
points = round( base × (0.5 + 0.5 × temps_restant / temps_total) )
```

`temps_total` est le temps par question choisi pour la partie : le barème ne dépend donc pas de ce réglage (répondre à mi-temps rapporte 75 % de `base`, que la question dure 10 s ou 30 s).

| Difficulté | `base` | Réponse instantanée | Réponse à la dernière seconde |
| ---------- | ------ | ------------------- | ----------------------------- |
| easy       | 100    | 100                 | ~50                           |
| medium     | 200    | 200                 | ~100                          |
| hard       | 300    | 300                 | ~150                          |

- `temps_restant` est calculé **par le serveur, à la réception** de la réponse (jamais à partir d'une heure envoyée par le client), puis borné entre 0 et `temps_total`.
- La difficulté utilisée est celle de la question (en Mix, une même partie mélange les barèmes).

**Départage** du classement : score décroissant, puis nombre de bonnes réponses décroissant, puis temps cumulé des bonnes réponses croissant. Les joueurs forfait sont classés derniers. En cas d'égalité parfaite, les joueurs ont le même rang et le rang suivant est sauté (1, 1, 3) ; une égalité à la première place donne un match nul (`winnerId: null`).

### 1.4 Déconnexion et abandon

| Situation                      | Comportement                                                                                                                                           | Statut |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| Déconnexion dans le `LOBBY`    | Le joueur a **5 s** pour revenir (un F5 ne le fait pas sortir). Passé ce délai, il est retiré du salon.                                                | fait   |
| L'hôte quitte le `LOBBY`       | L'hôte passe au joueur arrivé le plus tôt ; s'il n'en reste aucun, le salon est supprimé.                                                              | fait   |
| Déconnexion pendant la partie  | La partie continue. Le joueur a **15 s** pour revenir et reprend à la question en cours (il récupère l'état complet). Les questions manquées valent 0. | fait   |
| Pas de retour en 15 s          | Le joueur est marqué forfait et classé dernier.                                                                                                        | fait   |
| Un seul joueur restant         | La partie s'arrête, le joueur restant gagne par forfait.                                                                                               | fait   |
| `room:leave` pendant la partie | Forfait immédiat (pas de délai).                                                                                                                       | fait   |

« Déconnecté » veut dire : **aucun** onglet de ce joueur n'est connecté. La condition « tous ont répondu » ne compte que les joueurs connectés.

### 1.5 Questions

Les questions viennent de **notre base** : le seed (#16) importe 5 296 questions OpenTDB, soit quasiment tout leur catalogue. Le jeu n'appelle pas OpenTDB pendant une partie (plus de rate limit ni de session token à gérer).

Le tirage est fait par `QuestionsService` (#17) :

- au lancement, une ligne `Game` est créée avec la catégorie et la difficulté choisies, puis `pickQuestion(gameId, count)` tire `count` questions au hasard qui correspondent, **réparties entre les catégories** (en Mix, pas deux questions de la même catégorie tant que d'autres restent disponibles), et les inscrit dans `GameQuestion` (ordre = `position`) ;
- les choix de chaque question sont mélangés de façon **stable pour une partie** (`md5(gameId-answerId)`) et reçoivent les identifiants `"a"`, `"b"`, `"c"`, `"d"` : un joueur qui se reconnecte retrouve les mêmes lettres ;
- la bonne réponse **reste sur le serveur** : seuls les champs publics partent dans `question:new` (voir §2.5).

| Point                                                                                                                        | Statut            |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Tirage + mélange des choix                                                                                                   | fait (branche 17) |
| Mix (catégorie et/ou difficulté à `null`) : colonnes rendues optionnelles + filtre `IS NULL OR …`                            | fait              |
| `countAvailable(categoryOpentdbId, difficulty)` : nombre de questions disponibles, sans créer de `Game`                      | fait              |
| Erreur typée `NotEnoughQuestionsError`, traduite en `QUESTIONS_UNAVAILABLE`                                                  | fait              |
| Vrai / Faux dans un ordre fixe (True puis False)                                                                             | fait              |
| `GET /api/categories` : catégories (`opentdbId`, nom) et nombre de questions par difficulté, pour le formulaire des réglages | fait              |

Le nombre de questions disponibles est vérifié **dès que l'hôte change les réglages** (pas seulement au lancement) : 6 combinaisons catégorie / difficulté sur 72 ont moins de 15 questions. Une catégorie inconnue donne 0 question disponible. Si le tirage échoue quand même au lancement, le `Game` passe en `CANCELLED` et le salon revient au `LOBBY`.

### 1.6 Anti-triche

- La bonne réponse n'est jamais envoyée avant la révélation : `question:new` est construit champ par champ (ni `correctChoiceId`, ni id de question en base).
- Une seule réponse par joueur et par question, même avec plusieurs onglets ; les suivantes sont rejetées (`ALREADY_ANSWERED`).
- Réponse reçue après `deadline` + 300 ms → rejetée (`TOO_LATE`).
- Pendant la question, les autres joueurs voient **qui** a répondu, jamais **ce qu'il** a répondu.
- 50/50 : les choix retirés ne partent que vers le joueur qui l'utilise, et le mauvais choix gardé est tiré au hasard (retirer toujours les mêmes trahirait la bonne réponse).

### 1.7 Pouvoirs

Une **série de 3 questions d'affilée** donne **un pouvoir** : 3 bonnes réponses, ou 3 ratées (réponse fausse ou pas de réponse, même déconnecté). Le joueur choisit lequel au moment de l'utiliser :

| Pouvoir              | Effet                                                                                | Restriction                                                                         |
| -------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `fiftyFifty` (50/50) | Retire 2 mauvais choix, pour ce joueur seulement.                                    | Pas sur une question Vrai / Faux (`POWER_NOT_ALLOWED`, le pouvoir reste en réserve) |
| `freeze` (gel)       | Son chrono s'arrête 5 s : son échéance recule de 5 s, celle des autres ne bouge pas. | —                                                                                   |

- **Un pouvoir en réserve au plus.** Une série de 3 repart de zéro, qu'elle donne un pouvoir ou non (réserve déjà pleine). Pas de pouvoir gagné à la dernière question.
- Un pouvoir s'utilise sur la question en cours, **avant d'y répondre** (`power:use`) ; un seul par question, puisqu'on n'en a qu'un.
- 50/50 : les choix retirés arrivent dans l'accusé ; les choisir quand même est refusé (`INVALID_CHOICE`).
- Gel : les points comptent le chrono arrêté, `temps_restant = min(échéance − instant du gel, échéance + 5 s − réception)`. Répondre pendant le gel vaut autant que répondre au moment du gel. Le temps de réponse (départage) ne compte pas les secondes gelées. La révélation attend l'échéance la plus lointaine + 300 ms, sauf si tout le monde a répondu avant.
- Le salon voit **qui** utilise **quel** pouvoir (`power:used`), et à la révélation qui en a gagné un.
- Tout repart de zéro à chaque partie (rematch compris).

### 1.8 Hors périmètre v2

- Bot / mode solo : on garde l'idée, mais rien n'est prévu dans #21 / #23.
- Matchmaking automatique.
- Appel en direct à OpenTDB.

---

## 2. Protocole temps réel (socket.io)

### 2.1 Connexion et authentification — fait

- **Transport** : socket.io, namespace par défaut, chemin `/socket.io/`. En production, Nginx le transmet au backend derrière HTTPS (`https://localhost:8443`) ; en dev, Vite le transmet (`http://localhost:5173`). Jamais de connexion directe au port du backend depuis le navigateur.
- **Client** : un seul socket partagé (`frontend/src/lib/socket.ts`), `io({ autoConnect: false, withCredentials: true })`. Il est connecté après la connexion de l'utilisateur et déconnecté à sa déconnexion (`AuthContext`).
- **Authentification** : le JWT est dans le cookie `access_token` (`httpOnly`, `Secure`, `SameSite=Lax`, 1 h), envoyé automatiquement au handshake. Le backend enchaîne deux middlewares socket.io **avant** d'accepter la connexion :
  1. vérification du JWT → `socket.data.userId` (nombre, `User.id`) ;
  2. chargement du profil en base → `socket.data.profile` (`displayName`, `avatarUrl`).
- **Refus** (cookie absent, JWT invalide ou expiré, utilisateur introuvable) : le client reçoit `connect_error` avec `err.message === 'UNAUTHORIZED'`. Socket.io ne retente pas tout seul après un refus : le front doit renvoyer vers la page de connexion.
- **Plusieurs onglets** : chaque onglet a son propre socket, tous rattachés au même `userId`. Les messages d'un salon sont diffusés à **tous** les sockets de ses joueurs (canal `room:<code>`).
- **Expiration** : le JWT n'est vérifié qu'au handshake. Un socket ouvert survit à l'expiration du token ; une reconnexion après expiration est refusée.
- **Origin** : non vérifiée pour l'instant. Le risque est faible, car le cookie `SameSite=Lax` n'est pas envoyé depuis un autre site. Vérification prévue dans #31 (`allowRequest`).

### 2.2 Format des messages — fait

Chaque message est un événement socket.io : son **nom** remplace le `type` de la v1 (format `domaine:action`), et son contenu est un objet JSON.

Les types TypeScript de tous les événements, payloads, codes d'erreur et constantes sont dans `backend/src/game/protocol.ts` (`ClientToServerEvents`, `ServerToClientEvents`). Toute modification du protocole se fait là **et** dans cette spec.

**Client → serveur, avec accusé de réception.** Le client passe un callback (ou utilise `emitWithAck`). Le serveur y répond toujours par :

```ts
type Ack<T> = ({ ok: true } & T) | { ok: false; code: ErrorCode };
```

```ts
const res = await socket
  .timeout(5000)
  .emitWithAck('room:join', { roomCode: 'k7q2pm' });
if (!res.ok) showError(res.code); // ex. 'ROOM_FULL'
```

**Serveur → client** : `socket.on('room:state', (room) => …)`. Les messages du jeu (`game:*`, `question:*`, `player:*`) portent en plus `ts`, l'heure serveur en epoch ms (voir §2.6).

**Payload invalide** (champ manquant, en trop, mauvais type) : l'accusé de réception vaut `{ ok: false, code: 'BAD_MESSAGE', details: [...] }`, où `details` liste les problèmes (utile pour déboguer le front). Si le client n'a pas passé de callback, le serveur émet à la place l'événement `exception` (comportement de Nest).

**Limites** :

- taille max d'un message client : **4 Ko** ; au-delà, socket.io coupe la connexion (raison côté client : `transport close`) ;
- heartbeat : celui de socket.io (ping toutes les 25 s, coupure après 20 s sans réponse) ; Nginx coupe après 120 s d'inactivité ;
- limite de 20 messages / s : prévue dans #31.

### 2.3 États d'un salon

```
     plein + tous prêts                   3 s                   tous ont répondu / timeout
  LOBBY ───────────────▶ (COUNTDOWN) ──────────▶ (QUESTION) ─────────────────────────▶ (REVEAL)
    ▲                                                 ▲                                    │
    │ room:rematch (hôte)                             └────────── question suivante ──────┤
    │                                                                                      │ dernière question
    └──────────────────────────────── FINISHED ◀───────────────────────────────────────────┘
```

- `RoomState.state` vaut `LOBBY`, `PLAYING` ou `FINISHED`. Les phases entre parenthèses sont celles de la partie en cours pendant que le salon est en `PLAYING` ; elles se déduisent des messages de jeu reçus (`game:countdown`, `question:new`, `question:reveal`, `game:over`).
- Un salon en `PLAYING` ou `FINISHED` n'apparaît pas dans la liste des salons publics et refuse les nouveaux joueurs.
- Une action impossible dans l'état actuel répond `{ ok: false, code: 'INVALID_STATE' }`.

### 2.4 Messages client → serveur

| Événement       | Payload                                                       | Condition                                                   | Effet / réponse                                                                                                                                                                                                                                                                                                       | Statut     |
| --------------- | ------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `session:sync`  | —                                                             | connecté                                                    | `{ ok, rooms: RoomSummary[], currentRoom: RoomState \| null, currentGame: GameSnapshot \| null }`. Envoyé par le front en réponse à `session:ready`.                                                                                                                                                                  | fait       |
| `room:create`   | `{ name, maxPlayers, isPublic, mode?, settings? }`            | dans aucun salon                                            | Crée le salon, l'émetteur devient hôte. `settings` (facultatif) : réglages choisis dès la création, mêmes règles que `room:settings` ; les questions disponibles sont vérifiées **avant** de créer le salon (`QUESTIONS_UNAVAILABLE`, rien n'est créé). Sans `settings` : 5 questions, Mix, Mix, 15 s. `mode` : `CASUAL` (par défaut) ou `TOURNAMENT` (§4). `{ ok, room }` | fait       |
| `room:join`     | `{ roomCode }`                                                | dans aucun salon (ou déjà dans celui-ci)                    | Rejoint un salon en `LOBBY`. Code insensible à la casse et aux espaces. `{ ok, room }`                                                                                                                                                                                                                                | fait       |
| `room:leave`    | —                                                             | —                                                           | Quitte le salon (rien si on n'est dans aucun salon ; forfait si partie en cours). `{ ok }`                                                                                                                                                                                                                            | fait       |
| `room:ready`    | `{ ready: boolean }`                                          | `LOBBY`                                                     | Change son statut « prêt ». Si le salon est alors plein et que tous sont prêts, il passe en `PLAYING` et la partie est préparée : l'accusé de ce dernier « prêt » arrive après la préparation (`QUESTIONS_UNAVAILABLE` ou `NOT_ENOUGH_PLAYERS` possibles ; le salon revient alors au `LOBBY`). `{ ok }`               | fait       |
| `room:settings` | `{ questionCount, category, difficulty, secondsPerQuestion }` | `LOBBY`, hôte                                               | Modifie les réglages, remet tout le monde « non prêt ». Vérifie les questions disponibles. `{ ok }`                                                                                                                                                                                                                   | fait       |
| `room:start`    | —                                                             | —                                                           | **Retiré** (#35) : remplacé par le lancement automatique (voir `room:ready`).                                                                                                                                                                                                                                         | retiré     |
| `answer:submit` | `{ questionIndex, choiceId }`                                 | phase `QUESTION`                                            | Enregistre la réponse (une seule fois), sans dire si elle est juste. `{ ok }`                                                                                                                                                                                                                                         | fait       |
| `power:use`     | `{ questionIndex, power: 'fiftyFifty' \| 'freeze' }`          | phase `QUESTION`, pas encore répondu, un pouvoir en réserve | Utilise le pouvoir (§1.7). `{ ok, use: { power, removed: choiceId[], deadline, frozenUntil \| null } }` : `removed` = choix retirés (50/50), `deadline` = mon échéance                                                                                                                                                | #29        |
| `room:rematch`  | —                                                             | `FINISHED`, hôte                                            | Retour au `LOBBY`, mêmes joueurs, tous « non prêt ». `{ ok }`                                                                                                                                                                                                                                                         | fait       |
| `tournament:start` | — | `LOBBY`, salon `TOURNAMENT`, hôte (organisateur), salon plein et tous prêts | Verrouille le salon (`PLAYING`), tire le tableau et lance le premier duel (§4). Erreurs : `NOT_HOST`, `NOT_ENOUGH_PLAYERS`, `INVALID_STATE` (salon classique, déjà lancé), `QUESTIONS_UNAVAILABLE` (tournoi annulé, retour au `LOBBY`). `{ ok }` | fait |
| `room:kick`     | `{ userId }`                                                  | `LOBBY`, hôte                                               | Retire un joueur (bouton « Remove » du lobby).                                                                                                                                                                                                                                                                        | facultatif |

Validation des payloads :

- `name` : 1 à 30 caractères (espaces de début et de fin retirés) ; `maxPlayers` : entier de 2 à 6 (exactement 4 pour un tournoi) ; `isPublic` : booléen ; `mode` : `CASUAL` ou `TOURNAMENT`, facultatif ;
- `roomCode` : chaîne de 1 à 10 caractères ;
- `settings` de `room:create` : facultatif, mêmes règles que `room:settings` ci-dessous ;
- `questionCount` ∈ {5, 10, 15} ; `category` : `opentdbId` existant (liste : `GET /api/categories`) ou `null` ; `difficulty` ∈ {`easy`, `medium`, `hard`} ou `null` ; `secondsPerQuestion` ∈ {10, 15, 20, 30}. Les quatre champs sont obligatoires.

### 2.5 Messages serveur → client

| Événement             | Destinataires                       | Payload                                                                                                                                                                                                                                            | Statut                |
| --------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `session:ready`       | le socket qui vient de se connecter | `{ userId }` — à chaque connexion ; le front répond par `session:sync`                                                                                                                                                                             | fait                  |
| `room:state`          | tous les sockets du salon           | `RoomState` complet, à chaque changement                                                                                                                                                                                                           | fait                  |
| `lobby:rooms`         | tous les sockets connectés          | `RoomSummary[]`, à chaque changement de la liste des salons publics                                                                                                                                                                                | fait                  |
| `room:closed`         | tous les sockets du joueur sortant  | `{ code }` — le joueur n'est plus dans ce salon (départ ou fin du délai de grâce)                                                                                                                                                                  | fait                  |
| `game:countdown`      | salon                               | `{ ts, startsAt }`                                                                                                                                                                                                                                 | fait                  |
| `question:new`        | salon                               | `{ ts, index, total, category, difficulty, type, text, choices: [{ id, text }], deadline, durationMs }`                                                                                                                                            | fait                  |
| `question:progress`   | salon                               | `{ ts, index, answered: userId[] }`                                                                                                                                                                                                                | fait                  |
| `question:reveal`     | salon                               | `{ ts, index, correctChoiceId, results: [{ userId, choiceId \| null, correct, points, responseMs \| null, powerUsed \| null, powerGranted }], scores: [{ userId, score }], powers: [{ userId, available, correctStreak, missedStreak }], nextAt }` | fait (pouvoirs : #29) |
| `power:used`          | salon                               | `{ ts, index, userId, power, deadline }` — `deadline` : échéance de ce joueur (repoussée de 5 s par un gel)                                                                                                                                        | #29                   |
| `game:over`           | salon                               | `{ ts, ranking: [{ userId, score, correctCount, totalCorrectMs, forfeit, rank }], winnerId \| null, gameId }`                                                                                                                                      | fait                  |
| `game:rewards`        | salon                               | `{ ts, gameId, rewards: [{ userId, xpGained, breakdown: { participation, correctAnswers, victory }, previousLevel, progress: { xp, level, levelXp, nextLevelXp }, achievements: [{ code, name, description, icon }] }] }` — juste après `game:over`, une fois les résultats, l'XP et les succès enregistrés (§3.1) ; rien si la partie l'était déjà | fait (#45) |
| `player:disconnected` | salon                               | `{ ts, userId, graceUntil }`                                                                                                                                                                                                                       | fait                  |
| `player:reconnected`  | salon                               | `{ ts, userId }`                                                                                                                                                                                                                                   | fait                  |
| `player:forfeit`      | salon                               | `{ ts, userId }`                                                                                                                                                                                                                                   | fait                  |
| `tournament:state` | salon | `TournamentState` + `ts` : le tableau du tournoi, à chaque changement (aussi dans `RoomState.tournament`) | fait |
| `tournament:your-turn` | tous les sockets des **2 joueurs** du duel qui commence | `{ ts, roomCode, round, position, lastRound, opponentId }` — « à toi de jouer » (dernier tour : `position` 0 = finale, 1 = 3e place) | fait |

Dans `question:new`, `category` est le **nom** de la catégorie (pour l'affichage), `difficulty` vaut `easy` / `medium` / `hard`, `type` vaut `multiple` ou `boolean`, `text` est du **texte brut** (à afficher comme texte, jamais via `dangerouslySetInnerHTML`). `deadline` est un instant serveur (epoch ms).

`RoomState` (champs marqués _commit N_ : à venir) :

```json
{
  "code": "K7Q2PM",
  "name": "Salon de raph",
  "isPublic": true,
  "state": "LOBBY",
  "hostId": 12,
  "maxPlayers": 4,
  "settings": {
    "questionCount": 5,
    "category": null,
    "difficulty": null,
    "secondsPerQuestion": 15
  },
  "players": [
    {
      "userId": 12,
      "displayName": "raph",
      "avatarUrl": "/api/avatars/default.svg",
      "ready": true,
      "connected": true
    }
  ]
}
```

- `connected` : `false` pendant le délai de grâce d'un joueur qui n'a plus d'onglet ouvert.
- Les joueurs sont dans l'ordre d'arrivée (le premier est l'hôte d'origine).
- Le code fait 6 caractères, tirés d'un alphabet sans `0`, `O`, `1`, `I` ni `L` (lisible à voix haute).

`RoomSummary` (liste des salons publics en `LOBBY`) :

```json
{
  "code": "K7Q2PM",
  "name": "Salon de raph",
  "hostName": "raph",
  "playerCount": 1,
  "maxPlayers": 4
}
```

**Reconnexion pendant une partie** : `session:sync` renvoie aussi `currentGame` (`GameSnapshot`) : phase, compte à rebours, question en cours (forme de `question:new`), `myAnswer`, `answered`, révélation en cours, scores, forfaits, pouvoirs (`powers`, `myPower` = mon `use` sur la question en cours, `powersUsed` = les `power:used` de la question en cours) et, après la fin, `game:over`. Le client se réaffiche sans rien avoir gardé en local. L'état d'une partie terminée reste disponible jusqu'au rematch.

### 2.6 Synchronisation du temps

Les horloges du client et du serveur ne sont pas alignées. Le serveur envoie des instants absolus (`deadline`, `startsAt`, `nextAt`) **et** son heure `ts` sur chaque message de jeu. Le client calcule :

```
offset  = ts - Date.now()                 // à la réception
restant = deadline - (Date.now() + offset)
```

Le timer affiché est purement visuel : seule l'heure du serveur compte pour accepter une réponse.

### 2.7 Codes d'erreur

Renvoyés dans l'accusé de réception (`{ ok: false, code }`) ; la connexion reste ouverte.

| `code`                  | Cas                                                                                                | Statut |
| ----------------------- | -------------------------------------------------------------------------------------------------- | ------ |
| `ROOM_NOT_FOUND`        | Code de salon inconnu                                                                              | fait   |
| `ROOM_FULL`             | Salon plein                                                                                        | fait   |
| `ALREADY_IN_ROOM`       | Le joueur est déjà dans un autre salon                                                             | fait   |
| `INVALID_STATE`         | Action impossible dans l'état actuel (ou hors d'un salon)                                          | fait   |
| `BAD_MESSAGE`           | Payload mal formé ; l'accusé contient aussi `details` (voir §2.2)                                  | fait   |
| `NOT_HOST`              | Action réservée à l'hôte                                                                           | fait   |
| `NOT_ENOUGH_PLAYERS`    | Lancement avec moins de 2 joueurs ou des joueurs non prêts                                         | fait   |
| `QUESTIONS_UNAVAILABLE` | Pas assez de questions pour ces réglages ; l'accusé contient aussi `available` (nombre disponible) | fait   |
| `ALREADY_ANSWERED`      | Deuxième réponse à la même question                                                                | fait   |
| `WRONG_QUESTION`        | `questionIndex` différent de la question en cours                                                  | fait   |
| `TOO_LATE`              | Réponse (ou pouvoir) après son échéance + 300 ms ; l'échéance recule de 5 s après un gel           | fait   |
| `INVALID_CHOICE`        | `choiceId` qui n'existe pas pour cette question, ou retiré par mon 50/50                           | fait   |
| `NO_POWER`              | `power:use` sans pouvoir en réserve                                                                | #29    |
| `POWER_NOT_ALLOWED`     | 50/50 sur une question Vrai / Faux (le pouvoir reste en réserve)                                   | #29    |
| `UNAUTHORIZED`          | Socket sans identité (ne devrait pas arriver : le handshake l'aurait refusé)                       | fait   |
| `INTERNAL_ERROR`        | Erreur inattendue côté serveur (détail dans les logs du backend, jamais envoyé au client)          | fait   |
| `RATE_LIMITED`          | Trop de messages (> 20 / s)                                                                        | #31    |

**Connexion refusée ou coupée** (remplace les codes de fermeture de la v1) :

| Ce que voit le client                         | Cause                                                          |
| --------------------------------------------- | -------------------------------------------------------------- |
| `connect_error`, `message === 'UNAUTHORIZED'` | Cookie absent, JWT invalide ou expiré, utilisateur introuvable |
| `disconnect`, raison `transport close`        | Message de plus de 4 Ko, ou réseau coupé                       |
| `disconnect`, raison `io server disconnect`   | Coupé volontairement par le serveur                            |

### 2.8 Exemple de séquence (duel)

Pour jouer cette séquence sans front (deux joueurs simulés, comptes de démo Alice et Bob) :

```bash
podman compose -f dev/compose.yml -p transcendance_dev exec backend npx tsx scripts/duel.ts
```

```
A → room:create {name, maxPlayers:2, isPublic:true}   ← ack {ok, room:{code:"K7Q2PM"}}
                                                       S → A    room:state {players:[A]}
                                                       S → tous lobby:rooms [...]
B → room:join {roomCode:"k7q2pm"}                      ← ack {ok, room}
                                                       S → A,B  room:state {players:[A,B]}
A → room:settings {questionCount:10, category:null, difficulty:"medium", secondsPerQuestion:20}   ← ack {ok}
                                                       S → A,B  room:state
A → room:ready {ready:true}                            S → A,B  room:state
B → room:ready {ready:true}                            ← ack {ok}   (salon plein, tous prêts : Game créé, 10 questions tirées)
                                                       S → A,B  room:state {state:"PLAYING"}
                                                       S → A,B  game:countdown {ts, startsAt}
                                                       S → A,B  question:new {index:0, choices:[a,b,c,d], deadline}
B → answer:submit {questionIndex:0, choiceId:"c"}      ← ack {ok}
                                                       S → A,B  question:progress {answered:[B]}
A → answer:submit {questionIndex:0, choiceId:"a"}      ← ack {ok}
                                                       S → A,B  question:reveal {correctChoiceId:"c", results, scores, nextAt}
   … ×10 …
                                                       S → A,B  game:over {ranking, winnerId:B, gameId}
                                                       S → A,B  game:rewards {gameId, rewards}   (après l'enregistrement en base)
A → room:rematch                                       ← ack {ok}
                                                       S → A,B  room:state {state:"LOBBY"}
```

---

## 3. Persistance

Les salons vivent **en mémoire** du backend (une seule instance : ne pas activer `@socket.io/cluster-adapter`). Une partie lancée est enregistrée dans les tables existantes :

| Moment        | Écriture                                                                                                                                                                                                                                                                                                                                                                                      | Statut |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Lancement     | `Game` créé (statut `IN_PROGRESS`, catégorie et difficulté, `null` pour Mix ; titre = code du salon ; mode `DUEL` à 2 joueurs, `MULTIPLAYER` au-delà) + `GameQuestion` par le tirage. `Game.id` = `gameId`.                                                                                                                                                                                   | fait   |
| Fin de partie | En une transaction : `Game` passe en `FINISHED` (aussi après des forfaits : le dernier joueur gagne), `endedAt` ; une ligne `GamePlayer` par joueur (score, bonnes réponses, réponses données et temps moyen de réponse, forfait, rang) ; `User.totalScore`, `User.gamesPlayed` et `User.xp` mis à jour ; succès débloqués (`UserAchievement`, §3.1). **Idempotent** : seulement si la partie est encore `IN_PROGRESS`, sinon rien n'est écrit (#27). | fait   |

Une partie arrêtée sans résultat (salon vidé en cours de partie, arrêt du serveur) passe en `CANCELLED`, et ses résultats ne peuvent plus être enregistrés ensuite. Au démarrage, le backend clôt aussi les parties restées `IN_PROGRESS` : les salons vivent en mémoire, elles ne peuvent plus se terminer.

Colonnes ajoutées par la migration `game_mix_results` : `Game.categoryId` et `Game.difficulty` optionnels (Mix) ; `correctCount`, `forfeit` et `rank` dans `GamePlayer`. `Game.title` reçoit le code du salon.

Colonnes ajoutées par #27 dans `GamePlayer` : `answeredCount` (réponses données, justes ou fausses) et `avgResponseMs` (temps moyen de ces réponses en ms, secondes gelées exclues ; `null` si aucune). Pour une moyenne sur plusieurs parties, pondérer par `answeredCount`.

**Pourquoi idempotent** : deux enregistrements de la même partie ne doivent pas compter deux fois les stats des joueurs. La transaction commence par `UPDATE Game … WHERE status = 'IN_PROGRESS'` ; si aucune ligne ne change (déjà `FINISHED` ou `CANCELLED`), elle s'arrête. Deux appels simultanés : Postgres verrouille la ligne du `Game`, le second attend puis ne trouve plus `IN_PROGRESS`. Testé sur une vraie base : `src/game/game-results.e2e-spec.ts` (10 parties enregistrées en même temps, deux fois chacune).

Ces données alimentent l'historique et les statistiques du profil (page stats, #38 : score, rang, adversaires par partie), servies par l'API de stats (#28), réservée aux joueurs connectés :

- `GET /api/users/:username/stats` : parties, victoires (rang 1, sans forfait, seul au rang 1 : une égalité est un match nul), meilleur score, total, % de bonnes réponses, temps moyen, parties par catégorie, 20 derniers scores ;
- `GET /api/users/:username/matches?page=` : historique, 10 par page, la plus récente d'abord, avec tous les joueurs de chaque partie ;
- `GET /api/leaderboard?page=&sort=score|xp` : classement par total des points, puis par victoires (par défaut), ou par XP (#45) ; 10 par page, et `me` (ma ligne, même hors de la page). Chaque ligne donne aussi l'XP et le niveau.

Seules les parties `FINISHED` comptent. Formes exactes : `backend/src/stats/stats.dto.ts`.

---

## 4. Mode tournoi (#101)

Tournoi à élimination directe : des duels de quiz en 1 contre 1 qui réutilisent le moteur de partie (§1, §2). Le salon **est** le tournoi : les inscrits y restent du début à la fin (tableau, duels des autres en spectateur, chat, reconnexion).

### 4.1 Création, inscription, lancement

- Création : `room:create` avec `mode: 'TOURNAMENT'` et `maxPlayers: 4` (constantes `TOURNAMENT_MIN_PLAYERS` / `TOURNAMENT_MAX_PLAYERS` = 4 ; autre nombre refusé : `NOT_ENOUGH_PLAYERS` ou `ROOM_FULL`). L'hôte est l'**organisateur**.
- Inscription : rejoindre le salon (`room:join`) puis se dire prêt (`room:ready`), comme pour une partie classique. Le salon apparaît dans la liste publique avec `mode: 'TOURNAMENT'`.
- Lancement : **pas de lancement automatique** quand tout le monde est prêt. L'organisateur envoie `tournament:start` (bouton « Start tournament »), possible seulement si le salon est plein et que tous sont prêts. Le salon passe en `PLAYING` et n'accepte plus personne.

### 4.2 Tableau

- Au lancement, le serveur enregistre le `Tournament` en base puis tire au sort le tableau : 2 demi-finales, le **match pour la 3e place** (les 2 perdants des demi-finales), puis la finale (`TournamentMatch` : `round` 0 = demi-finales, 1 = dernier tour ; `position` dans le tour, au dernier tour 0 = finale et 1 = 3e place ; `playerIds` ; `gameId` ; `winnerId` ; `status` `PENDING` / `LIVE` / `DONE`).
- `TournamentState` = `{ tournamentId, matches, currentMatch, winnerId }`. `currentMatch` = indice du duel en cours (`null` entre deux duels) ; `winnerId` = champion, `null` tant que la finale n'est pas jouée.
- Ordre des duels : demi-finale 1, demi-finale 2, 3e place, finale (toujours en dernier : c'est le dernier élément de `matches`). Le tableau est envoyé au salon à chaque changement (`tournament:state` et `room:state`).

### 4.3 Un duel

- Chaque duel est une partie normale (§1) avec **seulement ses 2 joueurs** (`Game` en mode `DUEL`, réglages du salon). Avant le duel, ses 2 joueurs reçoivent `tournament:your-turn` (toast « Your turn! » où qu'ils soient dans l'app).
- Les messages de jeu vont à tout le salon : les autres inscrits **regardent** (question, chronomètre, révélation). Ils ne peuvent ni répondre ni utiliser de pouvoir (`INVALID_STATE`).
- Fin du duel : le vainqueur passe au tour suivant (**qualification automatique**) ; en demi-finale, le perdant va au match pour la 3e place. Égalité parfaite (§1.3, départage compris ; en pratique 0 point chacun) : le duel est **rejoué** par les mêmes joueurs.
- Pause de `TOURNAMENT_PAUSE_MS` (5 s) entre deux duels : tableau mis à jour, « Next duel in 5s ».
- Après la finale : `Tournament` passe en `FINISHED` avec `winnerId`, le salon passe en `FINISHED` (écran du champion, classement 1 à 4 : finale puis 3e place). `room:rematch` (« New tournament ») ramène au `LOBBY` avec un tableau vide.

### 4.4 Absence et forfait

- Pendant son duel : règles du §1.4 (départ ou 15 s sans revenir = forfait, l'adversaire gagne).
- Avant son duel : un joueur qui a quitté le salon perd par **forfait** sans jouer, l'adversaire passe (`DONE` sans `gameId`, « Won by forfeit »). Si les deux sont partis, l'un des deux est tiré au sort pour que le tableau se termine.
- Salon vidé : le tournoi passe en `CANCELLED`. Questions insuffisantes pour un duel : tournoi `CANCELLED`, salon de retour au `LOBBY` (l'organisateur peut changer les réglages et relancer).

### 4.5 Persistance

| Moment       | Écriture                                                                                                                                              | Statut |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Lancement    | `Tournament` (nom et code du salon, organisateur, inscrits, statut `IN_PROGRESS`).                                                                    | fait   |
| Chaque duel  | `Game` lié au tournoi (`tournamentId`, `round`, `position`) ; résultats enregistrés comme toute partie (§3, stats comprises). Un duel rejoué = plusieurs `Game` pour le même match (index, pas d'unicité). | fait   |
| Fin          | `Tournament` en `FINISHED` avec `winnerId` (le champion).                                                                                             | fait   |

Au démarrage, le backend passe en `CANCELLED` les tournois restés `IN_PROGRESS` (comme les parties, §3). Migrations : `tournament`, `tournament_replay`.
### 3.1 Progression : XP, niveaux et succès (#45)

Règles dans `backend/src/progression/progression.ts` (pur, testé), appliquées **dans la transaction de fin de partie** : XP et succès sont écrits avec les résultats, ou pas du tout, et l'idempotence (§3) vaut pour eux aussi.

**XP par partie** : 20 de participation (partie finie sans forfait) + 10 par bonne réponse (gardées même en cas de forfait) + 50 pour une victoire. Stockée dans `User.xp` ; le niveau s'en déduit, il n'est pas stocké.

**Niveaux** : passer du niveau n au niveau n+1 coûte 100 + 50 × (n − 1) XP (100, 150, 200…). XP totale pour atteindre le niveau n : 25 × (n − 1) × (n + 2) (niveau 2 : 100, niveau 5 : 700, niveau 10 : 2 700).

**Succès** (12), une fois chacun, dans `UserAchievement` (joueur, code, date, partie qui l'a débloqué) :

| Code             | Nom           | Condition                                                                          |
| ---------------- | ------------- | ---------------------------------------------------------------------------------- |
| `first_game`     | First steps   | Finir une partie (sans forfait)                                                    |
| `games_10`       | Regular       | Finir 10 parties                                                                   |
| `games_50`       | Die-hard      | Finir 50 parties                                                                   |
| `first_win`      | First victory | Gagner une partie                                                                  |
| `wins_10`        | Champion      | Gagner 10 parties                                                                  |
| `correct_100`    | Scholar       | 100 bonnes réponses au total                                                       |
| `all_categories` | Encyclopedia  | Rencontrer des questions de toutes les catégories (les parties Mix comptent)       |
| `streak_10`      | Unstoppable   | 10 bonnes réponses d'affilée dans une partie                                       |
| `perfect`        | Flawless      | Tout juste dans une partie de 5 questions ou plus, menée jusqu'au bout             |
| `lightning`      | Lightning     | 5 bonnes réponses ou plus dans une partie, temps moyen de réponse sous 3 s         |
| `full_house`     | Full house    | Finir une partie à 4 joueurs ou plus                                               |
| `level_10`       | Seasoned      | Atteindre le niveau 10                                                             |

Les cumuls (parties, victoires, bonnes réponses, catégories) sont lus en SQL dans la transaction, la partie qui finit comprise (`progression/totals.ts`). Le front reçoit les récompenses par `game:rewards` (§2.5) et les affiche aussitôt (toasts, podium).

API (joueurs connectés) :

- `GET /api/users/:username/progress` : niveau et bornes de la barre d'XP, tous les succès (débloqués avec leur date, ou non, avec l'avancement des cumuls) ;
- `GET /api/progression/rules` : gains d'XP et XP des 15 premiers niveaux, pour expliquer les règles à l'écran.

Formes exactes : `backend/src/progression/progression.dto.ts`. Testé sur une vraie base : `game-results.e2e-spec.ts` et `progression.e2e-spec.ts`.
