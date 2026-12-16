_This project has been created as part of the 42 curriculum by rafeger, thhuynh, jodde, lzannis, ankim ._

# QuizzArena — ft_transcendence

> _A real-time multiplayer quiz web application powered by the Open Trivia Database._

---

## Table of Contents

1. [Description](#description)
2. [Instructions](#instructions)
3. [Team Information](#team-information)
4. [Project Management](#project-management)
5. [Technical Stack](#technical-stack)
6. [Database Schema](#database-schema)
7. [Features List](#features-list)
8. [Modules](#modules)
9. [Individual Contributions](#individual-contributions)
10. [Resources](#resources)
11. [License & Credits](#license--credits)

---

## Description

### Overview

**QuizzArena** is a real-time multiplayer quiz web application built for the ft_transcendence project at 42 Paris.
Players create or join a game room (public, or private with a code), from 2 to 6 players. The host chooses the
category, the difficulty, the number of questions and the time per question; then everybody answers the same
question at the same time, and the fastest correct answers earn the most points. The server is the only referee:
it owns the timer, the scores and the correct answers.

Around the game, the platform offers user accounts (email and password, or a 42 account, with optional two-factor
authentication), friends with a real-time online status, a chat in each game room, statistics and match history,
leaderboards, 4-player tournaments, XP, levels and achievements. The interface is available in four languages,
including Persian with a right-to-left layout.

Questions come from the [Open Trivia Database (OpenTDB)](https://opentdb.com/): 5,296 questions in 24 categories,
imported once into an offline snapshot, so no external call is made during a game.

### Goal

- **Subject goal:** build a complete and secure web application (frontend, backend and database) that starts
  with a single command in containers, is served over HTTPS, handles many simultaneous users without race
  conditions or data corruption, and implements modules worth at least 14 points.
- **Team goal:** make a game that people actually want to play together (short, fair, real-time matches), and
  learn to deliver it as a team of five: one issue per task, reviewed pull requests, continuous integration and
  shared conventions, so that every member can explain and modify any part of the project.

### Key Features

- **Accounts & security:** sign up / log in with email and password (Argon2id hash) or with a 42 account
(OAuth 2.0); optional two-factor authentication (TOTP) with recovery codes; session in an HttpOnly cookie;
  HTTPS everywhere; every form validated on both the frontend and the backend.
- **Real-time multiplayer quiz:** public or private rooms, 2 to 6 players, ready system; host settings
  (category, difficulty or Mix, number of questions, time per question); 50/50 and freeze power-ups;
  server-side timer and scoring.
- **Reliable games:** a disconnected player keeps their seat for 15 seconds and gets back into the game when
  they reconnect; after that, the game goes on without them (forfeit).
- **Tournaments:** 4-player knockout bracket; the players who are not in the current duel watch it live.
- **Social:** friend requests (send, accept, refuse, remove), real-time online / in-game status, public profile
  pages, chat inside the game room.
- **Stats & progression:** statistics with charts, paginated match history, leaderboards (by score or by XP),
  XP, levels and 12 achievements.
- **Interface:** responsive design system with three themes (light, dark, papyrus); English, French, Korean and
  Persian (right-to-left); Privacy Policy and Terms of Service pages.

<!-- TODO: add a screenshot for each key feature above. -->

## Instructions

### Prerequisites

| Requirement | Version / detail | Why |
| ----------- | ---------------- | --- |
| **Linux or macOS** with `git` and `make` | any recent version | clone the repository, run the `Makefile` |
| **Docker** with **Compose v2** (`docker compose`) **or Podman** with `podman compose` | Docker Engine 24+ / Podman 4+ (tested on 42 computers: Podman, podman-compose 1.6.0) | builds and runs the 3 containers; the `Makefile` uses Podman if it is installed, Docker otherwise |
| **openssl** | any | generates the secrets of the `.env` file |
| **Free ports** | `8443` (HTTPS) and `8080` (HTTP, redirects to HTTPS) | the only ports opened on the host; no root rights needed |
| **Google Chrome** | latest stable | browser the project is tested on |
| **Internet access** | first build only | downloads the base images and npm packages |
| _Optional:_ a **42 intra account** | — | to register the 42 application used by "Log in with 42" |
| _Optional:_ an **authenticator app** | FreeOTP, Google Authenticator… | to test two-factor authentication |

Node.js, PostgreSQL and nginx do **not** need to be installed on the host: they run inside the containers
(`node:24-alpine`, `postgres:16-alpine`, `nginx:alpine`).

### Installation

```bash
# 1. Clone the repository
git clone git@github.com:rafeger/Transcendance.git
# 2. Configuration
cd Transcendance
cp .env.example .env #-> fill in variables in .env (POSTGRES_PASSWORD + DATABASE_URL, JWT_SECRET and TWOFA_ENC_KEY at least) => see Configuration section
```

### Configuration 

1. **(Remote access only) Find the host machine's IP:**
The OAuth callback URL is built automatically from the address you open in the browser, so the same build works on `localhost` or on a machine's IP. You only register a 42 application and set its credentials in `.env`.
   ```sh
   ip a        # e.g. 10.171.60.34
   ```
   For a local run, use `localhost` instead of the IP everywhere below.

2. **Register a 42 application** — intra → _Settings → API → Register a new app_:

   - **Name:** QUIZZARENA
   - **Description:** Quiz game for ft_transcendence
   - **Application type:** 42 Pedagogical Project
   - **Website:** `https://localhost:8443` (or `https://<MACHINE_IP>:8443`)
     _(42 allows several — also add `https://<MACHINE_IP>:8443/api/auth/42/callback` for remote access)_


3. **Fill in .env file**  with credentials
-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
| Variable              | Description                | Example                                                                                                                                                          |
| --------------------- | -------------------------- | -----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `NODE_ENV`            | Backend environment        | `production` (keep the default)                                                                                                                                  |
| `PORT`                | Backend port inside the container | `3000` (keep the default)                                                                                                                                 |
| `POSTGRES_USER`       | Database user              | `<user>`                                                                                                                                                         |
| `POSTGRES_PASSWORD`   | Database password          | 'openssl rand -hex 16'    (generate secret according to the security requirements)                                                                               |
| `POSTGRES_DB`         | Database name              | `transcendance`                                                                                                                                                  |
| `DATABASE_URL`        | Connection string used by Prisma — **must repeat the same user, password and database name** as above | `postgresql://<user>:<password>@db:5432/transcendance` (`db` = database service name) |
| `VITE_API_URL`        | Backend URL for the frontend in dev mode | `http://localhost:3000` (keep the default)                                                                                                         |
| `JWT_SECRET`          | Secret used to sign tokens | 'openssl rand -base64 32' (generate secret according to the security requirements)                                                                               |
| `TWOFA_ENC_KEY`       | Key encrypting the 2FA (TOTP) secrets — 32 bytes, base64 | 'openssl rand -base64 32' (required: the backend refuses to start without it)                                                      |
| `OAUTH_CLIENT_ID`     | 42 app UID                 | `u-s4t2ud-...` (provided by 42, never self-generated)                                                                                                            |
| `OAUTH_CLIENT_SECRET` | 42 app secret              | `s-s4t2ud-…`   (provided by 42, never self-generated)                                                                                                            |
-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
> ⚠️ Never commit the `.env` file. Only `.env.example` is versioned.

### Run the programm

3. **production mode**
```bash
# 3. Run in production mode
make
 # 4. Open the app
# https://localhost:8443 for local implementation
# or
# https://<MACINE_IP>:8443 for remote access implementation
```

4. **demo mode**
```bash
# 3. Run in production mode
make demo
 # 4. Open the app
# https://localhost:8443 for local implementation
# or
# https://<MACINE_IP>:8443 for remote access implementation
```

5. **log in**
  # casual login :
    - register a new user : username, email, password
    - login with : email and password
  # 2FA login:
    - when logged once, enable 2FA in profile page
    - logout
    - login again
    - follow the isntructions (you need a phone with an authenticator app like freeOTP or GoogleAuthenticator )
  # login with 42 :  
    Click **"Log in with 42"**, and accept the self-signed certificate warning if prompted.

6. **log in**

- make 🚀 build and start the project in production mode
- make dev 🚀 build and start the project in dev mode
- make demo 🚀 build and start in production mode with 4 demo user accounts already in database
- make down$ 🛑 stop containers (keep data)
- make down-dev 🛑 stop containers dev (keep data)
- make fclean 🧹 remove containers, images and volumes
- make fclean-dev 🧹 remove dev containers, images and volumes
- make re 🔄 fclean + make
- make re-dev 🔄 fclean-dev + make dev
- make debug 🔍 status + last logs of each service
- make debug-dev 🔍 status + last logs of each service
- make logs 📜 follow all logs
- make logs-dev 📜 follow all dev logs

## Project Management

---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
| Login       | Role(s)                                    | Responsibilities |
| -----       | -----------------                          | ---------------- |
| **rafeger** | **Product Owner** · Developer   | Wrote the product backlog and prioritised features; set up the GitHub project and the Git environment (monorepo, team conventions); organised the first team meetings. |
| **jodde**   | **Project Manager** · Developer | Kept meetings regular; tracked progress and deadlines and reminded the team of the project status; took over the schedule and task distribution when deadlines got tighter; managed blockers and the merge order. Designed the infrastructure (Docker / Podman, Makefile, HTTPS). |
| **lzannis** | **Tech Lead** · Developer       | Ensured the technical consistency of the project: arbitrated technical choices between members, coordinated the shared parts of the code and resolved merge conflicts between branches, guided interface choices. |
| **ankim**   | **Developer**                   | Data and game-room backend: database schema and migrations (Prisma), OpenTDB question import, rooms / lobbies, tournament system; continuous integration (GitHub Actions); demo data for the evaluation. |
| **thhuynh** | **Developer**                   | Frontend: React application skeleton, profile, lobby / waiting room and statistics pages; internationalization (English / French / Korean); room chat interface. |
-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

Roles were not fixed boxes: they evolved with the phases of the project and each member's availability, and relied on everyone's technical and interpersonal strengths. This flexibility is what kept the team together.

---

### Work organization

- **Task distribution:** by feature — one GitHub issue per task, with its expected outcome, assigned to one member; issues grouped into **5 weekly milestones** so the project progressed step by step.
- **Meetings:** — started by rafeger (PO), then kept regular by jodde (PM) - once or twice a week, on line at the beginning then live.
- **Roles over time:** rafeger launched the project organisation and the first meetings, then focused on the product backlog (PO). As deadlines got closer, jodde took over the project management (PM): meeting rhythm, schedule, task distribution and merge planning.
- **Technical choices:** the stack (React + NestJS) was chosen together; jodde designed the infrastructure (containers, Makefile, HTTPS); lzannis, as Tech Lead, kept the overall technical consistency and arbitrated choices between members.
- **Git workflow:** one branch per issue (`<issue-number>-<issue-title>`) → Pull Request reviewed by at least one other member → **Squash and merge** into `main`. Commit messages follow `CONTRIBUTING.md` (`type(scope): description (#issue)`). CI (GitHub Actions) runs lint, build and a dependency audit on every PR.
- **Documentation:** the GitHub wiki holds an **EXPLANATIONS** page and a **TESTS** page per issue, so any member can review, run and explain any part of the project.

### Tools

- **GitHub Issues / Projects** — task tracking, one issue per feature, assigned to a member; weekly milestones, compulsory PR review by another team member
- **GitHub wiki** — explanations and test procedures for each issue
- **Excalidraw** — shared board for the first drafts
- **Communication channels:** - Discord, online and live meetings

### Technical stack

The whole project is written in **TypeScript**, on the frontend and on the backend.

### Frontend

We chose these frameworks and languages because they give a good balance between development speed,
performance and maintainability.

- **React 19** — JavaScript library used to create user interfaces and reusable components.
- **TypeScript** — helps detect errors during development, improves code readability and makes the application easier to maintain.
- **Vite** — build tool that provides a fast development server and quick builds. In production, the compiled
  files are served by nginx: no development server runs during the evaluation.
- **Tailwind CSS 4** — styles the app directly in the components; colours are defined once as design tokens
  (three themes), and responsive layouts are easy to build.
- **React Router 7** — page routing (lobby, room, profile, friends, ranking, legal pages…).
- **TanStack Query 5** — fetching and caching of the REST API data.
- **React Hook Form + Zod 4** — forms and client-side validation (the backend validates again).
- **i18next / react-i18next** — translations (English, French, Korean, Persian) and right-to-left switch.
- **Socket.IO client** — real-time connection to the backend.
- **Recharts** (statistics charts), **lucide-react / react-icons** (icons), **qrcode.react** (2FA QR code).

### Backend

- **NestJS 12** (TypeScript, on **Node.js 24**) — the application is split into modules (auth, users, friends,
  events, game, stats, progression…) with dependency injection, guards and pipes. All routes are under `/api`.
- **Socket.IO 4** (`@nestjs/websockets`) — gateways for rooms, games, chat and presence; the user is identified
  at the handshake from the session cookie.
- **Authentication:** `@nestjs/jwt` (JWT stored in an HttpOnly cookie), **argon2** (Argon2id password hashing),
  **speakeasy** (TOTP), Node.js `crypto` (AES-256-GCM encryption of the 2FA secrets).
- **Validation:** **class-validator / class-transformer** with a global `ValidationPipe` on every DTO.
- **Security:** **helmet** (HTTP security headers), **@nestjs/throttler** (rate limiting), **cookie-parser**.
- **Tests and quality:** **Vitest** + **Supertest** (unit and integration tests), **oxlint**, **Prettier**.

### Database

- **PostgreSQL 16** + **Prisma 7 (ORM)**

Prisma is an open-source Object-Relational Mapping made specifically for Node.js and TypeScript. Prisma allows for the manipulation of databases (PostgreSQL) with typed code.
We describe our models and relations in a file (`schema.prisma`) and then Prisma generates a typed client (`Prisma Client`) to read and write the data. Because the technical stack used for this project is composed of TypeScript, we decided to use this database framework.

PostgreSQL is a free, open-source, object-relational database system for strict SQL compliance. It is widely used as a default backend for web and mobile app, analytics, and hybrid workloads -- which made it an obvious selection for this project.

Our data is strongly **relational** (users ↔ games ↔ players ↔ questions ↔ answers, friendships, tournaments),
and several actions must stay correct when many users act at the same time: PostgreSQL gives us **transactions**,
**foreign keys** and **unique constraints** (a player joins a game once, an achievement is unlocked once), and
SQL aggregates for the statistics and leaderboards. A document database would have made these guarantees harder.

### Other technologies & libraries

- **OpenTDB API** — question source (imported once into a JSON snapshot, then seeded at startup).
- **nginx** — single HTTPS entry point (TLS 1.2 / 1.3): serves the compiled frontend and forwards `/api` and
  `/socket.io` to the backend; HTTP requests are redirected to HTTPS.
- **Docker / Podman** + **Compose** — containerization; one command (`make`) builds and starts the 3 services
  (`frontend` with nginx, `backend`, `db`).
- **GitHub Actions** — continuous integration on every pull request: install, lint, build, tests and dependency audit.

### Justification of major technical choices

- **React + NestJS, both in TypeScript:** one language for the five of us, and the same types and validation
  ideas on both sides. NestJS imposes a clear structure (modules, services, controllers, gateways), which let us
  work in parallel on separate parts without stepping on each other. Both have large communities and good documentation.
- **Socket.IO rather than raw WebSockets:** game rooms need exactly what Socket.IO adds on top of WebSockets:
  rooms (one channel per game room), acknowledgements (each action gets an answer), and automatic reconnection.
  NestJS supports it out of the box.
- **Server-authoritative game:** the server owns the timer, the scores and the correct answer (sent only at the
  reveal). Clients cannot cheat, and every player sees the same state.
- **PostgreSQL + Prisma:** relational data and transactions (see [Database](#database)); Prisma for typed
  queries and versioned migrations, raw SQL where a query needs it (random question draw, aggregates).
- **JWT in an HttpOnly cookie** rather than in `localStorage`: JavaScript cannot read it, which limits the impact
  of an XSS attack; the same cookie authenticates the REST requests and the WebSocket handshake.
- **Light stack for 42 computers:** the reference machine is a 42 computer with rootless Podman and little free
  RAM. Hence: port 8443 instead of 443, full image names, compiled frontend served by nginx instead of a Node dev
  server, and no heavy extra service.

---

## Database Schema

The schema is defined in [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma) and applied with
versioned Prisma migrations. Each Prisma model is one PostgreSQL table (11 tables + 1 join table).

```mermaid
erDiagram
    User ||--o{ Friendship : "sends (userId)"
    User ||--o{ Friendship : "receives (friendId)"
    User ||--o{ RecoveryCode : has
    User ||--o{ UserAchievement : unlocks
    Game |o--o{ UserAchievement : "unlocked during"
    User ||--o{ GamePlayer : plays
    Game ||--o{ GamePlayer : has
    Game ||--o{ GameQuestion : contains
    Question ||--o{ GameQuestion : "used in"
    Question ||--|{ Answer : has
    Category ||--o{ Question : groups
    Category |o--o{ Game : "chosen for (null = Mix)"
    Tournament |o--o{ Game : "is made of"
    User ||--o{ Tournament : hosts
    User |o--o{ Tournament : wins
    User }o--o{ Tournament : "takes part in"

    User {
        int id PK
        int fortytwoId UK "nullable, 42 account id"
        string userName UK
        string email UK
        string passHash "nullable, Argon2id hash (null for 42 accounts)"
        string bio "nullable"
        string avatarUrl "nullable"
        boolean twoFactorEnabled
        string twoFactorSecret "nullable, AES-256-GCM encrypted"
        int totalScore
        int gamesPlayed
        int xp "level is derived from it"
        datetime createdAt
    }
    Friendship {
        int id PK
        int userId FK "who sent the request"
        int friendId FK "who received it"
        FriendshipStatus status "PENDING, ACCEPTED, BLOCKED"
        datetime createdAt
    }
    RecoveryCode {
        int id PK
        int userId FK
        string codeHash
        datetime usedAt "nullable"
        datetime createdAt
    }
    UserAchievement {
        int userId PK, FK
        string code PK "achievement id in the code catalogue"
        int gameId FK "nullable"
        datetime unlockedAt
    }
    Game {
        int id PK
        string title
        Mode mode "SOLO, DUEL, MULTIPLAYER"
        MatchStatus status "WAITING, IN_PROGRESS, FINISHED, CANCELLED"
        int categoryId FK "nullable = Mix"
        Difficulty difficulty "nullable = Mix"
        int tournamentId FK "nullable"
        int round "nullable, tournament round"
        int position "nullable, place in the round"
        datetime startedAt "nullable"
        datetime endedAt "nullable"
    }
    GamePlayer {
        int id PK
        int gameId FK
        int userId FK
        int score
        int correctCount
        int answeredCount
        int avgResponseMs "nullable"
        boolean forfeit
        int rank "nullable, 1 = winner"
        datetime joinedAt
        datetime finishedAt "nullable"
    }
    GameQuestion {
        int gameId PK, FK
        int questionId PK, FK
        int position
    }
    Question {
        int id PK
        string hash UK "avoids duplicates when seeding"
        string text
        QuestionType type "MULTIPLE, BOOLEAN"
        Difficulty difficulty "EASY, MEDIUM, HARD"
        int categoryId FK
    }
    Answer {
        int id PK
        int questionId FK
        string text
        boolean isCorrect
    }
    Category {
        int id PK
        int opentdbId UK
        string name UK
    }
    Tournament {
        int id PK
        string name
        string roomCode
        MatchStatus status
        int hostId FK
        int winnerId FK "nullable"
        datetime createdAt
    }
```

### Tables / relationships

| Table | Description | Key fields (type) | Relationships |
| ----- | ----------- | ----------------- | ------------- |
| `User` | A player account (email/password or 42) | `id` (int, PK), `userName` (string, unique), `email` (string, unique), `passHash` (string, nullable), `fortytwoId` (int, unique, nullable), `twoFactorEnabled` (boolean), `xp` / `totalScore` / `gamesPlayed` (int) | has many `GamePlayer`, `Friendship` (sent and received), `RecoveryCode`, `UserAchievement`; hosts, plays and wins `Tournament`s |
| `Friendship` | A friend request and its state | `id` (int, PK), `userId` / `friendId` (int, FK → `User`), `status` (enum) | `User` → `User`; unique `(userId, friendId)`: one request per pair |
| `RecoveryCode` | Single-use 2FA recovery codes | `id` (int, PK), `userId` (int, FK), `codeHash` (string), `usedAt` (datetime, nullable) | many per `User` |
| `UserAchievement` | Achievements unlocked by a player | `(userId, code)` (composite PK), `gameId` (int, FK, nullable), `unlockedAt` (datetime) | `User` 1–n; `Game` 0..1–n; the composite PK prevents unlocking twice |
| `Game` | One match (or one tournament duel) | `id` (int, PK), `mode` / `status` / `difficulty` (enums), `categoryId` (int, FK, nullable), `tournamentId` (int, FK, nullable), `round` / `position` (int, nullable) | has many `GamePlayer` and `GameQuestion`; belongs to a `Category` (none = Mix) and optionally to a `Tournament` |
| `GamePlayer` | A player's result in a game | `id` (int, PK), `gameId` / `userId` (int, FK), `score`, `correctCount`, `answeredCount`, `avgResponseMs` (int), `forfeit` (boolean), `rank` (int, nullable) | join between `User` and `Game`; unique `(gameId, userId)`: a player joins a game once |
| `GameQuestion` | Questions drawn for a game, in order | `(gameId, questionId)` (composite PK), `position` (int) | join between `Game` and `Question`; unique `(gameId, position)` |
| `Question` | An OpenTDB question | `id` (int, PK), `hash` (string, unique), `text` (string), `type` / `difficulty` (enums), `categoryId` (int, FK) | belongs to a `Category`; has 2 to 4 `Answer`s |
| `Answer` | A possible answer | `id` (int, PK), `questionId` (int, FK), `text` (string), `isCorrect` (boolean) | many per `Question` |
| `Category` | An OpenTDB category | `id` (int, PK), `opentdbId` (int, unique), `name` (string, unique) | has many `Question`s and `Game`s |
| `Tournament` | A tournament played in a room | `id` (int, PK), `name` / `roomCode` (string), `status` (enum), `hostId` (int, FK), `winnerId` (int, FK, nullable) | has many `Game`s (the duels); players linked through the implicit join table `_TournamentPlayers` |

**Enums:** `FriendshipStatus` (PENDING, ACCEPTED, BLOCKED) · `MatchStatus` (WAITING, IN_PROGRESS, FINISHED,
CANCELLED) · `Mode` (SOLO, DUEL, MULTIPLAYER) · `Difficulty` (EASY, MEDIUM, HARD) · `QuestionType` (MULTIPLE, BOOLEAN).

**Deletions:** deleting a user deletes their results, friendships, recovery codes and achievements (`Cascade`);
deleting a game keeps the achievements it unlocked (`gameId` set to null). The achievement catalogue (names,
conditions) lives in the code (`backend/src/progression/progression.ts`); the database only stores who unlocked what.

---

## Features List

----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
| Feature                                 | Description                                                                                                                                                     | Member(s)                                                          |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Sign up / log in (email + password)     | Account creation and login; Argon2id password hash; JWT session in an HttpOnly cookie; forms validated on the frontend (Zod) and the backend (class-validator)  | jodde (backend), lzannis (pages)                                   |
| Log in with 42                          | Sign in / sign up through 42's OAuth 2.0 (separate from email/password accounts)                                                                                | jodde                                                              |
| Two-factor authentication               | TOTP with QR code, two-step login, encrypted secret, hashed recovery codes                                                                                      | jodde                                                              |
| Security hardening                      | HTTPS only, security headers, rate limiting, input validation everywhere, secrets in `.env`                                                                     | jodde                                                              |
| User profile                            | View and edit one's profile (name, bio), avatar upload with a default avatar, public profile pages                                                              | thhuynh (profile page), rafeger (avatar), lzannis (public profile) |
| Friends                                 | Send, accept, refuse or cancel a friend request; remove a friend; friends list                                                                                  | lzannis                                                            |
| Online status                           | Friends' status (offline / online / in game) updated in real time                                                                                               | lzannis                                                            |
| Real-time connection                    | Socket.IO gateway authenticated by the session cookie; socket opened at login and closed at logout                                                              | lzannis, rafeger                                                   |
| Game rooms (lobby)                      | Public room list and private rooms by code, 2 to 6 players, ready system, host settings                                                                         | ankim (backend), thhuynh, lzannis (pages)                          |
| Quiz game                               | Server-authoritative engine: same question for everybody, server timer, speed-based scoring, reveal, final ranking                                              | rafeger                                                            |
| Game customization                      | Number of questions, category, difficulty or Mix, time per question; 50/50 and freeze power-ups                                                                 | rafeger, thhuynh                                                   |
| Disconnection & reconnection            | 15 s grace period then forfeit; a reloaded tab gets back into its game                                                                                          | rafeger (server), lzannis (client)                                 |
| Room chat                               | Real-time chat between the players of a room                                                                                                                    | jodde, thhuynh                                                     |                                                  
| Tournament                              | 4-player knockout bracket, walkovers, tied duels replayed, winner stored in the database                                                                        | ankim                                                              |
| Spectator view                          | During a tournament, the players who are not in the current duel watch it live                                                                                  | ankim                                                              |
| Statistics & match history              | Stats per player (games, wins, average answer time, favourite category) with charts; paginated match history                                                    | rafeger (API), thhuynh (pages)                                     |
| Leaderboard                             | Ranking by score or by XP                                                                                                                                       | rafeger, thhuynh                                                   |
| Gamification                            | XP, levels, 12 achievements, end-of-game rewards summary                                                                                                        | rafeger                                                            |
| Design system & themes                  | Reusable UI components, light / dark / papyrus themes, `/dev/ui` catalogue                                                                                      | rafeger                                                            |
| Languages                               | English, French, Korean and Persian, language switcher                                                                                                          | thhuynh, jodde                                                     |
| Right-to-left                           | Whole layout mirrored for Persian                                                                                                                               | jodde                                                              |
| Questions                               | 5,296 OpenTDB questions imported into an offline snapshot and seeded at startup; random selection per game                                                      | ankim (import), jodde (selection service)                          |
| Privacy Policy & Terms of Service       | Legal pages linked from the footer, in every language                                                                                                           | rafeger                                                            |
| One-command launch & HTTPS              | Docker / Podman Compose, `Makefile`, nginx reverse proxy with TLS                                                                                               | jodde                                                              |
| Continuous integration                  | Lint, build, tests and dependency audit on every pull request                                                                                                   | ankim                                                              |
| Demo data                               | `make demo` creates demo accounts and data for the evaluation                                                                                                   | ankim                                                              |
----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

## Modules

| Module                                                              | Type  | Pts | Member(s)                 | Status |
| ------------------------------------------------------------------- | ----- | --- | ------------------------- | ------ |
| Use a framework for both the frontend and backend (React + NestJS)  | Major | 2 | team                      | ✅ 
| Real-time features with WebSockets (Socket.IO)                      | Major | 2 | lzannis, rafeger, ankim   | ✅ 
| Complete web-based game (real-time multiplayer quiz)                | Major | 2 | rafeger, ankim, thhuynh   | ✅ 
| Remote players (separate computers, reconnection)                   | Major | 2 | lzannis, rafeger          | ✅ 
| Multiplayer game (more than two players: 2 to 6)                    | Major | 2 | rafeger, ankim            | ✅ 
| Use an ORM for the database (Prisma)                                | Minor | 1 | ankim                     | ✅ 
| Game statistics and match history                                   | Minor | 1 | rafeger, thhuynh          | ✅ 
| Game customization options                                          | Minor | 1 | rafeger, thhuynh          | ✅ 
| Remote authentication (OAuth 2.0 with 42)                           | Minor | 1 | jodde                     | ✅ 
| Complete 2FA (TOTP)                                                 | Minor | 1 | jodde                     | ✅ 
| Tournament system                                                   | Minor | 1 | ankim                     | ✅ 
| Gamification system                                                 | Minor | 1 | rafeger                   | ✅ 
| Spectator mode                                                      | Minor | 1 | ankim                     | ✅ 
| Custom-made design system (≥ 10 reusable components)                | Minor | 1 | rafeger                   | ✅ 
| Standard user management and authentication                         | Major | 2 | rafeger, thhuynh, lzannis | ✅ 
| Allow users to interact with other users (chat, profile, friends)   | Major | 2 | thhuynh, jodde, lzannis   | ✅ 
| Support for multiple languages (≥ 3)                                | Minor | 1 | thhuynh, jodde            | ✅ 
| Right-to-left (RTL) language support (Persian)                      | Minor | 1 | jodde                     | ✅ |
| **Total**                                                           |       | **25** merged |                           |        |

> **Points rule (subject):** 14 points are required; points above 14 only count as a bonus, **5 points maximum**.


### Module details


#### Framework for frontend and backend (Major)

- **Why:** A framework on each side gives the team a shared structure instead of ad-hoc code: React components and hooks for a very interactive interface, NestJS modules, dependency injection, guards and pipes for a backend split into clear parts. Both use TypeScript, so the five of us work with one language.
- **Implementation:** React 19 + Vite on the frontend; NestJS (TypeScript) on the backend, with modules, dependency injection and global validation.
- **Member(s):** team

#### Real-time features — WebSockets (Major)

- **Why:** A quiz played together needs the server to push the same state to every player at the same moment (question, timer, scores, room changes, presence). Polling over HTTP would be slower and heavier. Socket.IO adds rooms, acknowledgements and automatic reconnection on top of WebSockets.
- **Implementation:** Socket.IO gateway; JWT read from the HttpOnly cookie at the handshake; one room channel per game room; live room state, game events and presence.
- **Member(s):** lzannis, rafeger, ankim

#### Complete web-based game (Major)

- **Why:** The game is the heart of the project. A quiz suits a team of five: rules everybody understands, real content (OpenTDB), and a solid base for the other modules (real time, multiplayer, tournaments, customization, statistics).
- **Implementation:** real-time quiz on OpenTDB questions. The server is authoritative: timer, answers and points are computed server-side; the correct answer only leaves the server at the reveal. Clear rules and win / draw conditions (`GAME_SPEC.md`).
- **Member(s):** rafeger (engine, game screen), ankim (rooms), thhuynh (lobby)

#### Remote players (Major)

- **Why:** The game is meant to be played from different computers, so it has to deal with network latency and lost connections: a short disconnection must not ruin the game for the other players.
- **Implementation:** players on different machines join the same room over HTTPS / WSS; a disconnected player keeps their seat for a grace period and resynchronises on reconnection (`session:sync`).
- **Member(s):** lzannis, rafeger

#### Multiplayer game — more than two players (Major)

- **Why:** A quiz is more fun with a group of friends than in a duel. Supporting up to 6 players in the same room fits the game and reuses the same real-time engine.
- **Implementation:** 2 to 6 players per room; every player sees the same question at the same time; a question closes when all connected players have answered or the server timer expires.
- **Member(s):** rafeger, ankim

#### ORM (Minor)

- **Why:** Typed queries that match our TypeScript code, one schema file as the single source of truth, and versioned migrations so that every member (and the evaluation machine) gets the same database. Raw SQL stays available for the queries the ORM expresses badly.
- **Implementation:** Prisma schema and versioned migrations; raw SQL (`$queryRaw`) kept for the queries that need it (random draw, aggregates).
- **Member(s):** ankim

#### Game statistics and match history (Minor)

- **Why:** Every game result is already stored; statistics, history and leaderboards turn this data into feedback for the players and a reason to play again.
- **Implementation:** stats API (games, wins, average answer time, favourite category), paginated match history and leaderboard; profile charts.
- **Member(s):** rafeger (API), thhuynh (pages)

#### Game customization (Minor)

- **Why:** The host can adapt a game to the group (short or long, easy or hard, a favourite category), which makes games less repetitive; power-ups add a bit of strategy.
- **Implementation:** host settings with defaults — number of questions, category, difficulty (or Mix), time per question; power-ups (50/50, freeze); three visual themes.
- **Member(s):** rafeger, thhuynh

#### Remote authentication — OAuth 2.0 with 42 (Minor)

- **Why:** lets 42 users sign in without creating another password; authentication is delegated to a trusted provider (the school), so the app never handles their 42 password.
- **Implementation:** manual Authorization Code flow (no Passport). `GET /api/auth/42` generates a random `state` (short-lived cookie) and redirects to 42's `/oauth/authorize`. `GET /api/auth/42/callback` verifies `state` (CSRF protection), exchanges the `code` for an access token server-side (`x-www-form-urlencoded`), fetches the profile from `/v2/me`, then creates the account by the stable `fortytwoId` (an email already used by a password account is refused rather than linked, so 42 login cannot bypass that account's 2FA; username conflicts get a suffix). It issues the same HttpOnly JWT session cookie as password login, so the rest of the app is unchanged. The `client_secret` stays server-side in `.env`; the flow runs over HTTPS.
- **Member(s):** jodde

#### Two-factor authentication — TOTP (Minor)

- **Why:** Protects an account even if its password has leaked. TOTP works offline with any authenticator app, with no SMS cost and no phone number to store.
- **Implementation:** QR-code enrolment, two-step login with a short-lived pending token, secret encrypted at rest (AES-256-GCM), hashed recovery codes, protected deactivation (password + code). Reserved to email/password accounts.
- **Member(s):** jodde

#### Tournament system (Minor)

- **Why:** Gives players a goal beyond a single game: a short competition with a winner, built on the existing rooms and game engine.
- **Implementation:** 4-player rooms (the bracket logic also supports 8), server-side bracket (who plays whom, in which order), third-place match, walkovers; results stored in the database.
- **Member(s):** ankim

#### Gamification (Minor)

- **Why:** Rewards regular play and gives players short-term goals (next level, next achievement); it builds on the results already saved after each game.
- **Implementation:** XP and levels, 12 achievements, XP leaderboard; stored in the database and shown with progress bars and an end-of-game rewards summary.
- **Member(s):** rafeger

#### Spectator mode (Minor) 

- **Why:** In a tournament, the players who are not in the current duel would otherwise wait in front of an empty screen; watching the duel live keeps everyone involved.
- **Implementation:** during a tournament, the players of the room watch the current duel live. To claim the module: check that any user can watch an ongoing game.
- **Member(s):** ankim

#### Custom-made design system (Minor)

- **Why:** one set of components and colour tokens keeps the five members' pages consistent, makes themes and responsive layouts cheap, and avoids re-styling every page by hand.
- **Implementation:** reusable components in `frontend/src/components/ui/` (Avatar, Badge, Button, Card, Field, Input, Modal, PresenceBadge, ProgressBar, Select, Spinner, Toast); colour palette defined once as Tailwind tokens with three themes (light, dark, papyrus); icons from lucide-react; catalogue page `/dev/ui`. _Typography: to complete (rafeger)._
- **Member(s):** rafeger

#### Standard user management (Major) 

- **Why:** The base of any multi-user application: players need an identity others can recognise (name, avatar, profile page) and a way to find their friends; the social features depend on it.
- **Implementation:** editable profile, avatar upload with a default avatar, profile page; friends and real-time online status (#123, #125).
- **Member(s):** rafeger (avatar), thhuynh (profile page), lzannis (profile API, friends)

#### Allow users to interact (Major)

- **Why:** A multiplayer game is social: players want to talk in the room, look at each other's profile and keep their friends to play together again.
- **Implementation:** basic chat scoped to the game room, profile pages, friends system — all three required.
- **Member(s):** thhuynh, jodde (chat), lzannis (friends)

#### Multiple languages (Minor) 

- **Why:** Our players (and our team) are international. With i18next, every text lives in translation files, so a language can be added without touching the components.
- **Implementation:** react-i18next, English / French / Korean (+ Persian), language switcher; all user-facing text must be translatable.
- **Member(s):** thhuynh, jodde

#### Right-to-left language support (Minor) 

- **Why:** Supporting a right-to-left language proves that the layout really is language-independent: the whole interface must be mirrored, not only the text. Persian is a widely used right-to-left language.
- **Implementation:** Persian; `dir="rtl"` set on `<html>` when the language changes; logical Tailwind classes (`start` / `end`, `ps` / `pe`…) so the whole layout is mirrored, not only the text.
- **Member(s):** jodde

---

## Individual Contributions

### rafeger

- **Contributed to:**
  - [Project] Monorepo setup and team conventions (formatting rules, GitHub issue template, Prettier), README skeleton (#53, #64, #73)
  - [Game] Quiz rules and WebSocket protocol specification — `GAME_SPEC.md` (#63)
  - [UI] Design system: Tailwind theme tokens (light / dark), reusable components, `/dev/ui` catalogue (#71)
  - [UI] Papyrus theme (default theme) and account menu (#117)
  - [Users] Avatar upload with a default avatar (#84)
  - [Real-time] Socket tied to the session: opened at login, reset when the account changes, closed at logout (#87)
  - [Game] Server-authoritative game engine and game gateway: full game, disconnections, forfeits, reconnection, rematch, results saved to the database (#98)
  - [Game] Game screen: question, answers, timer, reveal, scoreboard (#99)
  - [Game] Game customization: time per question, 50/50 and freeze power-ups (#105)
  - [Stats] Statistics API, match history and leaderboard, stats page wired to real data (#105)
  - [Gamification] XP, levels and achievements, end-of-game rewards, XP leaderboard (#118)
  - [Legal] Privacy Policy and Terms of Use in 4 languages
  - [Quality] Load test with 30–50 simultaneous players and race-condition fixes
  - [i18n] Last hard-coded texts translated, achievement names in notifications

- **Challenges & solutions:**
  - **Server-authoritative game engine**
    - the server owns the timer, the scoring and the ranking; the client only sends the chosen answer
    - the correct answer is only sent at the reveal; answers removed by a 50/50 are only sent to that player
    - pure `GameSession` engine with an injectable clock: deterministic tests without real timers
    - score based on the remaining time (`base × (0.5 + 0.5 × remaining / duration)`), with a 300 ms grace for network latency
  - **Disconnections**
    - 15 s grace period during a game, then forfeit; `session:sync` puts a reloaded tab back into its game
    - games still running at shutdown are cancelled, and leftover ones are cleaned up at startup
  - **Saving results safely**
    - one transaction: game `FINISHED`, per-player results, totals, XP and achievements
    - idempotent: `updateMany … WHERE status = 'IN_PROGRESS'`, so a game can only be saved once
    - an achievement can only be unlocked once (composite primary key `(userId, code)`)
  - **Avatar upload**
    - file type checked on the magic bytes, 2 MB max, random file names, default avatar when none is set
  - **Design system and themes**
    - colours defined once as Tailwind tokens, with `dark:` and `papyrus:` custom variants: no hard-coded colours in components
  - **Concurrency (load test)**
    - script simulating 30–50 players: last-seat races, duplicate answers, disconnection bursts, crossed friend requests, then a database consistency check
    - found 8 failing checks out of 16; fixed with a Postgres advisory lock on each friend pair, conditional updates instead of read-then-write, and cancelling a game whose room empties while it starts: 16/16```

### thhuynh

- **Contributed to:**
  - [Frontend] Project skeleton: React, Vite, routing, Tailwind, layout (#61)
  - [Users] Profile page: view and edit (#68)
  - [Game] Lobby page and waiting room (#77, #82)
  - [Stats] Stats page: charts, match history, leaderboard (#95)
  - [UI] First version of the papyrus theme (branch 34, integrated in #117)
  - [i18n] English / French / Korean translations _(in progress)_
  - [Chat] Room chat: frontend _(in progress)_

- **Challenges & solutions:** _(to complete)_
  - **[Frontend] Project skeleton: React, Vite, routing, Tailwind, layout (#61)**
    - setting up the React Project structure, configuring the React Router for navigation
    - importing Tailwind CSS for styling, and creating a reusable layout shared accross pages
  - **[Users] Profile page: view and edit (#68)**
    - Implementing a profile page that allows users to view and edit their profile.
    - Using React state to manage profile and form inputs, enabling users to update their 
    informations and see the changes reflected in the interface.
  - **[Game] Lobby page and waiting room (#77, #82)**
    - Creating a lobby page and a waiting room to manage players and prepare games.
    Provide a way for players to create or join multiplayer game rooms.
    - Developping a lobby page with a form that allows players to create a new room or join a room via
    a room code. A waiting room is created to let players wait before the game starts.
  - **[Stats] Stats page: charts, match history, leaderboard (#95)**
    - Display players statistics by using charts, match history, and a leaderboard.
    - In the profile page, we add reusable charts components to vizualize players statistics,
    also a match history to sum up all his games, with a leaderboard.
  - **[i18n] English / French / Korean translations**
    - Make the website accessible to users speaking different languages.
    - Implementing i18n with English, French and Korean, allowing users to switch between the three
    languages.
  - **[Chat] Room chat: frontend**
    - Implementing a chat room allowing users to communicate between them in the waiting room.
    

### jodde

- **Contributed to:**
  - [Infra] Docker Compose and Makefile: one-command launch
  - [Auth] Email + password sign-up and login (backend)
  - [Infra] Nginx reverse proxy over HTTPS / TLS
  - [Backend] Question selection service
  - [Security] Application-wide hardening (#31)
  - [Auth] OAuth 2.0 "Log in with 42" (#30, #109)
  - [Auth] Two-factor authentication (TOTP) (#41)
  - [i18n] Persian translation and right-to-left layout _(in progress)_
  - [Chat] Room chat: backend _(in progress)_

- **Challenges & solutions:**
  - **[Infra] One-command launch (Docker Compose + Makefile)**
    - two build paths: dev (Vite HMR) and prod
    - multi-stage Dockerfile to shrink image size
    - Prisma migration step at startup, seed compiled to JS and run at startup, gated by SEED_DEMO_USERS so demo accounts are never seeded in prod
  - **[Auth] Email + password (backend)**
    - password protection: argon2id hashing, request throttling
    - session handling: session token with HttpOnly, Secure and SameSite flags
    - global auth guard, with @Public for open routes
    - JWT signed with HS256, algorithm enforced at verification (verifyOptions: { algorithms: ['HS256'] }) to prevent alg:none / algorithm-confusion attacks
    - generic error messages + dummy hash on login to avoid user enumeration and timing leaks
  - **[Backend] Question selection service**
    - Prisma $queryRaw to refine and optimize the SQL queries
    - random shuffling of questions and of answers, stable answer shuffle via an md5() hash (reproducible across restarts)
    - TypeScript typing of the returned data
    - atomic "create game + insert its questions" in a transaction; positions via the ROW_NUMBER() window function
 - **[Security] Application-wide hardening (issue #31)**
  - Audit-first: IDOR (two accounts), form validation (front + back), login enumeration
    (status / message / timing) — no critical leak found
  - Hardening: Helmet security headers, Content-Security-Policy (nginx), global rate limiting
    (+ strict login throttle), request body-size limit, CORS restricted to the same origin
  - Verified: secrets never committed (`git log --all -- .env`); WebSocket auth at the
    handshake (JWT, HS256 enforced)
  - **[Auth] OAuth 2.0 "Log in with 42"**
    - manual Authorization Code flow (chosen over Passport to fully understand and debug it)
    - CSRF protection via a random `state` verified at the callback
    - account creation by the stable `fortytwoId`; `passHash` made optional, and password login rejects accounts without one
    - no automatic linking with an existing email/password account: it would let a 42 login bypass that account's 2FA, or take over an account pre-registered with someone else's email
  - **[Auth] Two-factor authentication (TOTP)**
    - two-step login: a short-lived "pending" token (5 min) rejected everywhere (HTTP guard and WebSocket handshake) until the code is verified
    - TOTP secret encrypted at rest (AES-256-GCM); recovery codes hashed with argon2id; brute force limited (5 attempts / min)
    - 2FA reserved to email/password accounts (42 accounts already rely on 42's own 2FA)

### lzannis

- **Contributed to:**
  - [Product] Backlog, user journeys and mock-ups (Excalidraw) (#62)
  - [Real-time] Authenticated Socket.IO gateway (#74)
  - [Auth] Sign-up and login pages, protected routes (#81)
  - [Users] Profile API and pages rework (#90, #92, #93)
  - [Game] Client-side disconnection and reconnection (#102)
  - [Docs] Wiki pages (explanations + tests) for issues #8, #18, #24, #25, #35
  - [Social] Friends system and online status

- **Challenges & solutions:**
  - **[Real-time] Authenticated gateway**
    - JWT read from the HttpOnly cookie at the WebSocket handshake; a socket registry handles several tabs for the same user
  - **[Auth] Frontend forms**
    - the same validation rules on both sides: zod schemas (frontend) mirroring the backend DTOs
  - **[Game] Reconnection**
    - connected / disconnected status shown live; room state restored after a reload
  - **[Real-Time] Game**
    - keep track of all the changes from the Profile, and update the Player Profile in the Room in real time.
  - **[Backend] Profile**
    - Set up the private Profile of a player with the informations logged during the subscription
  - **Experience**:
    - NestJS (Backend): The strict folder hierarchy and module interconnections initially required an adaptation period to understand how controllers, services, and providers wire together. Once understoods, I really appreciated the hierarchy of it, which made it easier to keep track of my mates changes, or link modules together like USERS, FRIENDS and EVENTS and GAMES. 
    - React (Frontend): Getting started was much faster, though it took more practice to fully grab the modularity of the Context system. What stood out most to me was component versatility and the ability to dynamically update styles and UI states across the entire application from reusable building blocks.

### ankim

- **Contributed to:**
- [Infra] CI/CD Github Workflows: clean continuous integration
- [Backend] NestJS Skeleton
- [Data] Importation of OpenTDB via API
- [Data] Creation and establishment of Prisma + schemas
- [Backend] Creation of rooms + implementation
- [Backend] Creation of tournament logic

- **Challenges & solutions:** <...>

[Infra] CI/CD GitHub Workflows: clean continuous integration
- GitHub Actions on every push/PR: backend, frontend and Docker jobs.
- Clean install, lint, build, tests and a security audit.
[Backend] NestJS Skeleton
- NestJS app split into modules (auth, users, game, events, stats… -- created after, using the base).
- Shared Prisma service, config, REST + WebSockets, runs in Docker.
[Data] Importation of OpenTDB via API technology
- Script that pulls Open Trivia DB questions and handles the rate limit.
- Decodes them, adds category/difficulty and saves them for the seed.
[Data] Creation and establishment of Prisma + schemas
- Using API technology
- PostgreSQL schema: users, questions, games, players, answers.
- Versioned migrations and a seed, so everyone has the same database.
[Backend] Creation of rooms + implementation
- Using gateway I.O technology
- Real-time rooms with a code, public/private, 2–6 players, ready system.
- Handles disconnects, forfeits and rematches; starts automatically.
[Backend] Creation of tournament logic
- Using gateway I.O technology
- 4-player knockout bracket started by the host.
- Winners move up automatically, ties replayed, absent players forfeit, "your turn" notice.

---

## Resources

### References

**Frontend — React, TypeScript, Tailwind**
- [React — official tutorial (FR)](https://fr.react.dev/learn)
- [React Tutorial for Beginners — Programming with Mosh (video)](https://www.youtube.com/watch?v=SqcY0GlETPk)
- [TypeScript handbook — Utility types](https://www.typescriptlang.org/docs/handbook/utility-types.html)
- [Discover TypeScript — OpenClassrooms (FR)](https://openclassrooms.com/fr/courses/8039116-decouvrez-typescript)
- [Tailwind CSS — Installation with Vite](https://tailwindcss.com/docs/installation/using-vite)
- [Recharts - A composable charting library built on React components](https://recharts.github.io/en-US/)
- [React icons](https://react-icons.github.io/react-icons/)

**Forms and validation — React Hook Form, Zod, class-validator**
- [React Hook Form — Get started](https://react-hook-form.com/get-started/)
- [React form validation with React Hook Form and Zod — SitePoint](https://www.sitepoint.com/react-form-validation-hook-form-zod/)
- [React Hook Form with Zod validation: a complete guide with TypeScript — Medium](https://medium.com/@toukir.ahamed.pigeon/react-hook-form-with-zod-validation-a-complete-guide-with-typescript-aacbcb370a8b)
- [Zod and React Hook Form — Thomas Lambert (FR)](https://www.thomas-lambert-dev.com/articles/zod-react-hook-form/)
- [Créer vos formulaires avec React Hook Form — Louis-Étienne Girard (FR)](https://www.louisetiennegirard.fr/blog/creer-vos-formulaires-avec-react-hook-form)
- [Formulaires et validation en React — Andy Cinquin (FR)](https://andy-cinquin.fr/course/frameworks-javascript/formation-complete-react/formulaires-validation)
- [Tuto react-hook-form et Zod combinés — From Adam to Deve (FR, video)](https://www.youtube.com/watch?v=bZNwQ5Pvt2s)
- [class-validator cheatsheet: NestJS validation patterns — DEV](https://dev.to/seenu-subhash/class-validator-cheatsheet-useful-decorators-and-nestjs-validation-patterns-2025-1c43)

**Internationalization**
- [React i18next (Complete Tutorial) — Cosden Solutions (video)](https://www.youtube.com/watch?v=U4_P_l3L_EA)

**Backend — NestJS**
- [NestJS documentation](https://docs.nestjs.com/)
- [NestJS — First steps](https://docs.nestjs.com/first-steps)
- [Construisez un backend avec Node.js et NestJS — OpenClassrooms (FR)](https://openclassrooms.com/fr/courses/8972111-construisez-un-backend-avec-node-js-et-nestjs/9052727-comprenez-le-role-de-node-js-dans-une-application-web)

**Real-time — WebSockets**
- [Socket.IO — Tutorial](https://socket.io/docs/v4/tutorial/introduction)
- [Using WebSockets in NestJS — GeeksforGeeks](https://www.geeksforgeeks.org/javascript/using-websockets-in-nestjs/)

**Database — PostgreSQL, Prisma**
- [Prisma — Relations](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/relations)
- [Prisma — One-to-many relations](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/relations/one-to-many-relations)
- [Prisma — Environment variables](https://www.prisma.io/docs/orm/v7/more/dev-environment/environment-variables)
- [Prisma ORM Full Course 2025 — PedroTech (video)](https://www.youtube.com/watch?v=gimSKEsWYb4)
- [Relational vs document databases — Prisma Data Guide](https://www.prisma.io/dataguide/types/relational-vs-document-databases)
- [Database normalization explained: 1NF, 2NF, 3NF, BCNF — Centron](https://www.centron.de/en/tutorials/database-normalization-explained-1nf-2nf-3nf-bcnf-guide)

**Security — sessions, 2FA**
- [OWASP — Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [TOTP demystified: how time-based one-time passwords secure your logins — Medium](https://medium.com/@raditya.mit/totp-demystified-how-time-based-one-time-passwords-secure-your-logins-3798339ed29c)

**Infrastructure — containers, reverse proxy**
- [Podman documentation](https://docs.podman.io/)
- [Docker documentation](https://docs.docker.com/)
- [How to build and run Next.js applications with Docker Compose and Nginx — Docker blog](https://www.docker.com/blog/how-to-build-and-run-next-js-applications-with-docker-compose-nginx/)

**Data source — questions**
- [Open Trivia Database](https://opentdb.com/)
- [Open Trivia Database — API documentation](https://opentdb.com/api_config.php)

**Team workflow**
- [Useful GitHub workflow for the PR review process — Medium](https://medium.com/@rajajawahar77/useful-github-workflow-for-the-pr-review-process-31a7855eaa1e)

### AI usage

AI assistants were used as a **support tool**, not as a substitute for the team's work: every line that
was kept was read, understood and, where needed, rewritten by the member in charge, so that each of us
can explain and modify it during the evaluation. Code was always reviewed by at least one other team
member before being merged.

_Tools: Claude (Anthropic) — Gemini (Google)._

| **Planning** | Splitting the project into coherent tasks to create the GitHub issues, estimating and balancing the effort between members, and listing the expected outcome of each issue. 
                  Grouping the issues into **5 milestones, one per week**, so that the project progressed step by step in a logical order.                                                    | GitHub issues and milestones |
| **Research** | Writing summary notes on the technical knowledge needed before starting a task, and recommending documentation and articles to read (see [References](#references)).         | Infrastructure, authentication, database, real-time, i18n |
| **Learning** | Testing the knowledge we had acquired by asking us questions, helping us work out the answers, and widening the topic to understand its stakes beyond the project itself 
                (e.g. security trade-offs, alternatives to the chosen technology).                                                                                                            | All modules, preparation of the evaluation |
| **Code review** | Pointing out blocking issues and omissions (bugs, security gaps, unhandled edge cases, subject requirements) and suggesting possible solutions, which the author then chose,
                     adapted and implemented.                                                                                                                                                 | Pull requests before peer review |
| **Project follow-up** | Gathering the status of the project and of the remaining tasks; helping to identify priorities (merge order, modules to secure) and to make technical trade-offs.   | Weekly follow-up, merge planning |
| **README** | Preparing summary material by collecting, from the Git history, the merged pull requests and the GitHub wiki, the work done by each developer. 
                This produced a **working draft** that each developer then completed and amended according to their own work and knowledge.                                                   | Team Information, Modules, Individual Contributions, References |

---

## License & Credits

### Project

This project was created as part of the 42 curriculum, for educational purposes.
_License: to be decided by the team (no `LICENSE` file yet) — without one, the code remains under the authors' copyright._

### Question data — Open Trivia Database

The quiz questions come from the [Open Trivia Database](https://opentdb.com/), licensed under
[Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/).

- **Attribution:** OpenTDB is credited here, in the Terms of Service and in the question snapshot itself
  (`backend/prisma/seed/questions.json`, fields `source` and `license`).
- **ShareAlike:** our offline snapshot of the questions is a derivative of their database, so it is shared
  under the same CC BY-SA 4.0 license.

### Main open-source libraries

| Library | Used for | License |
| ------- | -------- | ------- |
| [NestJS](https://nestjs.com/) | Backend framework | MIT |
| [Prisma](https://www.prisma.io/) | ORM and database migrations | Apache-2.0 |
| [React](https://react.dev/) | Frontend framework | MIT |
| [Tailwind CSS](https://tailwindcss.com/) | Styling | MIT |
| [Socket.IO](https://socket.io/) | Real-time communication (server and client) | MIT |
| [i18next](https://www.i18next.com/) / [react-i18next](https://react.i18next.com/) | Internationalization | MIT |
| [React Hook Form](https://react-hook-form.com/) / [Zod](https://zod.dev/) | Forms and validation | MIT |
| [Recharts](https://recharts.org/) | Statistics charts | MIT |
| [argon2](https://github.com/ranisalt/node-argon2) | Password hashing | MIT |
| [speakeasy](https://github.com/speakeasyjs/speakeasy) / [qrcode.react](https://github.com/zpao/qrcode.react) | 2FA (TOTP) and QR codes | MIT / ISC |
| [Lucide](https://lucide.dev/) | Icons | ISC |

All these licenses allow use in this project; their full texts are included with each package in `node_modules`.
