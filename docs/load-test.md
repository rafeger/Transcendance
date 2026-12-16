# Test de charge : utilisateurs simultanés

Le sujet exige que plusieurs utilisateurs puissent jouer en même temps sans
conflit ni corruption de données. Le script `backend/scripts/load-test.ts`
simule 30 à 50 joueurs qui jouent tous en même temps contre le backend
(sockets et API), puis il vérifie la base.

## Lancer le test

Il faut que les conteneurs de dev tournent (`make dev`).

```bash
make load-test               # 40 joueurs
make load-test players=50    # de 30 à 50 joueurs
make load-test keep=1        # garde les comptes et les parties du test en base
```

Le test dure environ 35 s. Il crée ses propres comptes, nommés
`lt<run>_<n>`, et les supprime à la fin avec leurs parties. Le code de
sortie vaut 0 si tous les contrôles passent et 1 sinon.

Les courses de la partie « amis » ont aussi un test e2e qui tourne sur la
vraie base :

```bash
docker compose -f dev/compose.yml -p transcendance_dev exec backend npm run test:e2e -- friends
```

### Une adresse par joueur

Chaque joueur simulé envoie sa propre adresse dans l'en-tête
`X-Forwarded-For` (`10.77.0.1`, `10.77.0.2`…). Sans ça, les 40 connexions
viendraient de la même adresse, et la limite de 5 connexions par minute et
par adresse (#103) bloquerait le test dès le 6e joueur.

En production, ce n'est pas une faille. nginx ajoute la vraie adresse du
client à la fin de l'en-tête (`$proxy_add_x_forwarded_for`), et le backend
(`trust proxy 1`) ne lit que cette dernière adresse. Le script, lui, parle
directement au backend dans le conteneur, sans passer par nginx.

## Ce que fait le script

Avec 40 joueurs, le script ouvre 9 salons de 4 places, puis 20 paires
d'amis jouent en même temps que les parties.

| Scénario | Ce qui se passe | Attendu |
|---|---|---|
| Dernière place | Chaque salon est rempli à 3 joueurs sur 4. Les 13 joueurs restants demandent tous les salons à la fois : 117 demandes pour 9 places. | 1 seul gagnant par salon. Les autres reçoivent `ROOM_FULL` ou `ALREADY_IN_ROOM`. |
| Création en double | Un même compte, ouvert dans deux onglets, crée un salon depuis les deux au même instant. | 1 seul salon. L'autre onglet reçoit `ALREADY_IN_ROOM`. |
| Réponses en double | Chaque réponse part deux fois en même temps. Un joueur l'envoie aussi depuis un 2e onglet, donc trois fois. | 1 seule réponse acceptée. Les autres reçoivent `ALREADY_ANSWERED`, ou `TOO_LATE` si la question est déjà close. |
| Départs au lancement | Le dernier « prêt » lance la préparation de la partie. Pendant qu'elle se prépare en base, les autres quittent le salon. Trois variantes : tout le monde part, il reste 1 joueur, il en reste 2. | Pas de partie fantôme. La partie se joue à 2 s'il en reste 2. |
| Déconnexions en rafale | Après la 1re question, 3 joueurs d'un salon perdent leur connexion au même instant ; 2 d'entre eux reviennent au bout de 2 s. Dans un autre salon, les 4 joueurs se déconnectent sans revenir. | Ceux qui reviennent continuent la partie. Les autres sont déclarés forfait après 15 s, et la partie est enregistrée normalement. |
| Amis : demandes croisées | A→B et B→A envoyées au même instant. | 1 seule demande en base. La seconde reçoit 409. |
| Amis : demande ×3 | La même demande A→B envoyée trois fois en même temps. | 1 demande créée et deux 409. |
| Amis : accepter / annuler | B accepte au moment où A annule. | Une seule des deux actions réussit, et la base suit le gagnant. |
| Amis : double accept, double retrait | B accepte deux fois. Puis A et B se retirent l'un l'autre au même instant. | Une seule réussite à chaque fois, une seule notification, et plus aucune ligne à la fin. |

## Contrôles en base

À la fin du test, le script vérifie :

- **Parties :**
  - aucune partie n'est restée `IN_PROGRESS` ;
  - une partie `FINISHED` a une date de fin, ses joueurs, leurs rangs et le bon mode (`DUEL` si 2 joueurs, sinon `MULTIPLAYER`) ;
  - une partie `CANCELLED` n'a aucun résultat.
- **Réponses :**
  - pour chaque joueur, `correctCount ≤ answeredCount ≤` nombre de questions ;
  - une réponse envoyée plusieurs fois n'est acceptée qu'une fois ;
  - `answeredCount` en base est égal au nombre de réponses acceptées côté client (pour les joueurs restés connectés).
- **Profils :** `gamesPlayed`, `totalScore` et `xp` sont égaux à la somme des parties, recalculée en SQL avec les règles d'XP de `progression.ts`.
- **Succès :** chaque succès débloqué est rattaché à une partie que le joueur a jouée.
- **Amis :**
  - l'état final de chaque paire est cohérent avec les réponses HTTP ;
  - dans toute la base, aucune paire n'existe dans les deux sens et personne n'est son propre ami.
- **Erreurs :** aucune erreur serveur, c'est-à-dire aucun HTTP 5xx et aucun `INTERNAL_ERROR`.

## Résultats avant correctifs

Mesuré sur `main` (ed6c8db0) avec 40 joueurs : **8 contrôles sur 16 en échec**.

| Problème | Observé | Cause |
|---|---|---|
| Demandes croisées | 5 paires sur 5 avec 2 lignes en base (A→B et B→A), et deux réponses 201. | La vérification (`findFirst`) puis la création (`create`) ne sont pas atomiques : les deux requêtes vérifient avant que l'une écrive. La contrainte d'unicité `(userId, friendId)` ne couvre qu'un sens. |
| Même demande ×3 | Des 500 dans 5 paires sur 5 (9 au total). | Même course. Ici, la contrainte d'unicité bloque le doublon, mais son erreur (P2002) n'est pas gérée. |
| Accepter / annuler | Acceptation en 500 dans 3 paires sur 5. Dans les 2 autres, acceptation et annulation toutes deux en 200, et la ligne effacée. | Les deux lisent la demande encore `PENDING`, puis écrivent sans recontrôler. L'annulation efface la ligne, et l'acceptation échoue (P2025). Dans l'autre ordre, l'annulation efface une amitié qui vient d'être acceptée. |
| Double acceptation | Deux 200 et deux notifications « demande acceptée ». | Même lecture puis écriture sans contrôle. |
| Double retrait | Un 500 dans 5 paires sur 5. | Les deux trouvent l'amitié, et le second `delete` ne trouve plus de ligne (P2025). |
| Salon vidé pendant le lancement | 2 parties restées `IN_PROGRESS`, sans joueurs. | `startRoom` crée la partie en base, puis voit qu'il ne reste plus assez de joueurs et rouvre le salon, sans annuler la partie. Elle restait ouverte jusqu'au prochain redémarrage du serveur. |
| Partie jouée à 2 au lieu de 4 | Partie `MULTIPLAYER` avec 2 joueurs. | Le mode est fixé à la création, avec les 4 joueurs présents au lancement. |

## Correctifs

**Amis (`friends.service.ts`) :**

- `sendRequest` vérifie et crée la demande dans une transaction Prisma qui commence par `pg_advisory_xact_lock(min(A, B), max(A, B))`. C'est un verrou Postgres sur la paire, le même dans les deux sens, libéré à la fin de la transaction. Une seconde demande sur la même paire attend la fin de la première, voit sa demande et répond 409. Ce correctif ne demande pas de migration.
- `acceptRequest` utilise `updateMany` avec la condition `id`, destinataire = moi et `status = PENDING`. `cancelRequest` utilise `deleteMany` avec la condition `id`, `status = PENDING` et « j'en fais partie ». Le contrôle et l'écriture se font ainsi dans une seule requête. Si rien n'a changé (`count = 0`), on relit la ligne pour renvoyer la même erreur qu'avant (404, 403 ou 400).
- `removeFriend` utilise `deleteMany` puis vérifie `count`. Le second retrait reçoit 404 et ne déclenche pas de notification.

**Parties :**

- `game.gateway.ts` : quand le salon s'est vidé pendant la préparation, la partie créée en base passe en `CANCELLED` (`cancelInDb`), comme le faisait déjà le chemin des tournois.
- `game-results.service.ts` : le mode est recalculé au moment de l'enregistrement, avec les joueurs vraiment en partie. Ça se fait dans la même transaction qui passe la partie en `FINISHED`.

**Tests :**

- tests unitaires mis à jour, avec des cas pour les courses ;
- `friends.e2e-spec.ts` rejoue les courses sur Postgres : les 4 tests échouent sans le correctif et passent avec ;
- deux tests de `game.gateway.spec.ts` échouent sans le correctif du lancement ;
- les tests de `GameResultsService` (enregistrement, XP, succès, idempotence) étaient désactivés (commentés) sur `main` depuis le passage des noms de succès en clés de traduction : ils sont réactivés, avec ces clés et le mode recalculé.

## Ce qui tenait déjà, et pourquoi

- **Dernière place et création en double :** `RoomsService` vit en mémoire, et Node exécute le JavaScript sur un seul fil. `rooms.join` vérifie la place et l'ajoute sans aucun `await` entre les deux, donc deux demandes ne peuvent pas s'intercaler. C'est le « verrou en mémoire » du sujet. Pour `room:create`, l'`await` (le comptage des questions) a lieu avant la vérification synchrone `ALREADY_IN_ROOM`, pas entre la vérification et la création.
- **Réponses en double :** le moteur de partie (`GameSession`) est lui aussi synchrone. La première réponse est enregistrée, et la suivante reçoit `ALREADY_ANSWERED`. Si tous les joueurs ont déjà répondu, la question est close immédiatement et le doublon reçoit `TOO_LATE`.
- **Enregistrement des résultats :** `save` est idempotent. `updateMany … WHERE status = 'IN_PROGRESS'` fait que la partie n'est enregistrée qu'une fois (#27). Les cumuls sont mis à jour par `increment` dans la même transaction.
- **Déconnexions :** il y a un délai de grâce de 15 s pendant la partie, puis un forfait. Le salon est supprimé quand le dernier joueur part. Les deux salons « en rafale » finissent `FINISHED` avec des résultats cohérents.

## Résultats après correctifs

Les 16 contrôles passent, à chaque passage :

| Joueurs | Salons | Demandes pour la dernière place | Parties | Paires d'amis | Durée | Contrôles |
|---|---|---|---|---|---|---|
| 30 | 6 | 72 pour 6 places | 4 `FINISHED`, 2 `CANCELLED` | 15 | 30,6 s | 16/16 ✅ |
| 40 | 9 | 117 pour 9 places | 7 `FINISHED`, 2 `CANCELLED` | 20 | 33,0 s | 16/16 ✅ |
| 50 | 11 | 187 pour 11 places | 9 `FINISHED`, 2 `CANCELLED` | 25 | 35,1 s | 16/16 ✅ |

Les 2 parties `CANCELLED` viennent des salons vidés pendant le lancement : c'est le comportement attendu.

Réponses du serveur avec 40 joueurs, après correctifs :

```
answer:submit                        ok ×110, ALREADY_ANSWERED ×79, TOO_LATE ×51
DELETE /friends/:friendId            200 ×5, 404 ×5
DELETE /friends/requests/:id         200 ×2, 400 ×3
PATCH /friends/requests/:id/accept   200 ×8, 400 ×5, 404 ×2
POST /friends/requests               201 ×20, 409 ×15
room:join (dernière place)           ok ×9, ALREADY_IN_ROOM ×64, ROOM_FULL ×44
room:ready (lancement)               ok ×1, NOT_ENOUGH_PLAYERS ×2
```

Chaque perdant d'une course reçoit une erreur 4xx claire : plus aucune 500.

## Limites et remarques

- **Un seul processus backend.** Les salons et les parties vivent en mémoire : le verrou « en mémoire » ne vaut que pour une instance. Avec plusieurs instances, il faudrait un état partagé, par exemple Redis et l'adaptateur socket.io. Ce n'est pas prévu dans le projet.
- **Ordre des messages d'un même socket.** La validation des messages est asynchrone (`ValidationPipe`), donc deux événements envoyés à la suite par le même socket ne sont pas forcément traités dans l'ordre. Un `room:leave` peut ainsi passer avant un `room:ready` envoyé juste avant, qui reçoit alors `INVALID_STATE`. Ça n'a aucun effet sur la base.
- **Salon entièrement déconnecté.** Le dernier joueur dont le délai expire gagne par forfait des autres : c'est la règle existante du moteur.
- **Anciennes données.** Le contrôle « toute la base » signale aussi les paires d'amis en double créées avant le correctif. Si c'est le cas, cette requête les liste :

  ```sql
  SELECT f1.* FROM "Friendship" f1
    JOIN "Friendship" f2 ON f2."userId" = f1."friendId" AND f2."friendId" = f1."userId";
  ```
