_This project has been created as part of the 42 curriculum by rafeger, thhuynh, jodde, lzannis, ankim ._

# <Project Name> — ft_transcendence

> One-line pitch: e.g. _A real-time multiplayer quiz web application powered by the Open Trivia Database._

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

**<Project Name>** is a web-based quiz platform built for the ft_transcendence project at 42 Paris.
Players can <...>. Questions are sourced from the [Open Trivia Database (OpenTDB)](https://opentdb.com/).

### Goal

<!-- The objective of the project, both from the subject's point of view and the team's. -->

### Key Features

- <!-- e.g. User accounts & authentication -->
- <!-- e.g. Solo and multiplayer quiz games -->
- <!-- e.g. Real-time matches -->
- <!-- e.g. Leaderboards & stats -->
- <!-- e.g. Friends / chat -->

mettre des screens pour chaque truc mentionne au dessus .

## Instructions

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

## Team Information

| Login       | Role(s)                         | Responsibilities 
| -----       | --------------------------------| 
| **rafeger** | **Product Owner** · Developer   | Wrote the product backlog and prioritised features; set up the GitHub project and the Git environment (monorepo, team conventions); organised the first team meetings. 
| **jodde**   | **Project Manager** · Developer | Kept meetings regular; tracked progress and deadlines and reminded the team of the project status; took over the schedule and task distribution when deadlines got tighter; managed blockers and the merge order. Designed the infrastructure (Docker / Podman, Makefile, HTTPS). 
| **lzannis** | **Tech Lead** · Developer       | Ensured the technical consistency of the project: arbitrated technical choices between members, coordinated the shared parts of the code and resolved merge conflicts between branches, guided interface choices. 
| **ankim**   | **Developer**                   | Data and game-room backend: database schema and migrations (Prisma), OpenTDB question import, rooms / lobbies, tournament system; continuous integration (GitHub Actions); demo data for the evaluation. 
| **thhuynh** | **Developer**                   | Frontend: React application skeleton, profile, lobby / waiting room and statistics pages; internationalization (English / French / Korean); room chat interface. 

Roles were not fixed boxes: they evolved with the phases of the project and each member's availability, and relied on everyone's technical and interpersonal strengths. This flexibility is what kept the team together.
---

### Work organization

- **Task distribution:** by feature — one GitHub issue per task, with its expected outcome, assigned to one member; issues grouped into **5 weekly milestones** so the project progressed step by step.
- **Meetings:** _(to fill: frequency, format)_ — started by rafeger, then kept regular by jodde (PM).
- **Roles over time:** rafeger launched the project organisation and the first meetings, then focused on the product backlog (PO). As deadlines got closer, jodde took over the project management (PM): meeting rhythm, schedule, task distribution and merge planning.
- **Technical choices:** the stack (React + NestJS) was chosen together; jodde designed the infrastructure (containers, Makefile, HTTPS); lzannis, as Tech Lead, kept the overall technical consistency and arbitrated choices between members.
- **Git workflow:** one branch per issue (`<issue-number>-<issue-title>`) → Pull Request reviewed by at least one other member → **Squash and merge** into `main`. Commit messages follow `CONTRIBUTING.md` (`type(scope): description (#issue)`). CI (GitHub Actions) runs lint, build and a dependency audit on every PR.
- **Documentation:** the GitHub wiki holds an **EXPLANATIONS** page and a **TESTS** page per issue, so any member can review, run and explain any part of the project.

### Tools

- **GitHub Issues / Projects** — task tracking, one issue per feature, assigned to a member; weekly milestones, compulsory PR review by another team member
- **GitHub wiki** — explanations and test procedures for each issue
- **Excalidraw** — shared board for the first drafts
- **Communication channels:** - Discord, online and live meetings

### Frontend

- <React, Tailwind CSS, Vite / TypeScript, CSS, HTML> — <why>
  We chose these frameworks and languages because it provides a good balance between development speed, performance and maintainability.
  **React** is a JavaScript library used to create user interfaces and reusable components
  **TypeScript** helps detecting errors during development, improves code readability and makes the application easier to maintain.
  **Vite** is a build tool that provides a fast development server and quick builds. Tailwind CSS is used to style the app directly in the components. You can manage define colors and create responsive interfaces.

### Backend

- <framework / language> — <why>

### Database

- **<Prisma ORM, POSTGRESQL >** — <why>
Prisma is an open-source Object-Relational Mapping made specifically for Node.js and TypeScript. Prisma allows for the manipulation of databases (PostgreSQL) with typed code. 
We describe our models and relations in a file (`schema.prisma`) and then Prisma generates a typed client (`Prisma Client`) to read and write the data. Because the technical stack used for this project is composed of TypeScript, we decided to use this database framework. 

PostgreSQL is a free, open-source, object-relational database system for strict SQL compliance. It is widely used as a default backend for web and mobile app, analytics, and hybrid workloads -- which made it an obvious selection for this project. 

### Other technologies & libraries

- **OpenTDB API** — question source
- <WebSockets lib, auth lib, reverse proxy, etc.>
- **Docker / Podman** — containerization

### Justification of major technical choices

<!-- Explain trade-offs: why this framework over another, constraints of the subject, team experience, etc. -->

---

## Database Schema

<!-- Replace with your real schema. Mermaid renders natively on GitHub. -->

```mermaid
erDiagram
    USER ||--o{ GAME_PLAYER : plays
    GAME ||--o{ GAME_PLAYER : has
    GAME ||--o{ GAME_QUESTION : contains
    QUESTION ||--o{ GAME_QUESTION : used_in
    USER ||--o{ FRIENDSHIP : has

    USER {
        int id PK
        string username
        string email
        string password_hash
        string avatar_url
        datetime created_at
    }
    GAME {
        int id PK
        string mode
        string status
        datetime started_at
        datetime ended_at
    }
    GAME_PLAYER {
        int id PK
        int game_id FK
        int user_id FK
        int score
    }
    QUESTION {
        int id PK
        string category
        string difficulty
        string text
        string correct_answer
    }
    GAME_QUESTION {
        int id PK
        int game_id FK
        int question_id FK
        int position
    }
    FRIENDSHIP {
        int id PK
        int user_id FK
        int friend_id FK
        string status
    }
```

### Tables / relationships

| Table  | Description | Key fields |
| ------ | ----------- | ---------- |
| `user` | <...>       | <...>      |
| `game` | <...>       | <...>      |
| <...>  | <...>       | <...>      |

---

## Features List

| Feature            | Description | Member(s) |
| ------------------ | ----------- | --------- |
| <Authentication>   | <...>       | <login>   |
| <Quiz game (solo)> | <...>       | <login>   |
| <Multiplayer>      | <...>       | <login>   |
| <Leaderboard>      | <...>       | <login>   |
| <...>              | <...>       | <...>     |
| Log in with 42     | Sign in / sign up through 42's OAuth 2.0 (separate from email/password accounts) | jodde |

---

## Modules

<!-- WORKING DRAFT (2026-12-13) — built from the team's module review of 2026-12-09 and the current `main`.
     Before submission: remove the Status column and every module that is not fully working and demonstrable
     ("a non-functional module = 0 points"). -->

| Module                                                              | Type  |Pts| Member(s)                 | Status 
| --------------------------------------------------------------------| ----  | - | --------------------------| 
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
| Right-to-left (RTL) language support (Persian)                      | Minor | 1 | jodde                     | ✅ 

| **Total** | | **25** merged | | |

> **Points rule (subject):** 14 points are required; points above 14 only count as a bonus, **5 points maximum**.


### Module details

<!-- One block per module. "Why" is mandatory for modules of choice; keep "Implementation" short and concrete. -->

#### Framework for frontend and backend (Major)

- **Implementation:** React 19 + Vite on the frontend; NestJS (TypeScript) on the backend, with modules, dependency injection and global validation.
- **Member(s):** team

#### Real-time features — WebSockets (Major)

- **Implementation:** Socket.IO gateway; JWT read from the HttpOnly cookie at the handshake; one room channel per game room; live room state, game events and presence.
- **Member(s):** lzannis, rafeger, ankim

#### Complete web-based game (Major)

- **Implementation:** real-time quiz on OpenTDB questions. The server is authoritative: timer, answers and points are computed server-side; the correct answer only leaves the server at the reveal. Clear rules and win / draw conditions (`GAME_SPEC.md`).
- **Member(s):** rafeger (engine, game screen), ankim (rooms), thhuynh (lobby)

#### Remote players (Major)

- **Implementation:** players on different machines join the same room over HTTPS / WSS; a disconnected player keeps their seat for a grace period and resynchronises on reconnection (`session:sync`).
- **Member(s):** lzannis, rafeger

#### Multiplayer game — more than two players (Major)

- **Implementation:** 2 to 6 players per room; every player sees the same question at the same time; a question closes when all connected players have answered or the server timer expires.
- **Member(s):** rafeger, ankim

#### ORM (Minor)

- **Implementation:** Prisma schema and versioned migrations; raw SQL (`$queryRaw`) kept for the queries that need it (random draw, aggregates).
- **Member(s):** ankim

#### Game statistics and match history (Minor)

- **Implementation:** stats API (games, wins, average answer time, favourite category), paginated match history and leaderboard; profile charts.
- **Member(s):** rafeger (API), thhuynh (pages)

#### Game customization (Minor)

- **Implementation:** host settings with defaults — number of questions, category, difficulty (or Mix), time per question; power-ups (50/50, freeze); three visual themes.
- **Member(s):** rafeger, thhuynh

#### Remote authentication — OAuth 2.0 with 42 (Minor)

- **Why:** lets 42 users sign in without creating another password; authentication is delegated to a trusted provider (the school), so the app never handles their 42 password.
- **Implementation:** manual Authorization Code flow (no Passport). `GET /api/auth/42` generates a random `state` (short-lived cookie) and redirects to 42's `/oauth/authorize`. `GET /api/auth/42/callback` verifies `state` (CSRF protection), exchanges the `code` for an access token server-side (`x-www-form-urlencoded`), fetches the profile from `/v2/me`, then creates the account by the stable `fortytwoId` (an email already used by a password account is refused rather than linked, so 42 login cannot bypass that account's 2FA; username conflicts get a suffix). It issues the same HttpOnly JWT session cookie as password login, so the rest of the app is unchanged. The `client_secret` stays server-side in `.env`; the flow runs over HTTPS.
- **Member(s):** jodde

#### Two-factor authentication — TOTP (Minor)

- **Implementation:** QR-code enrolment, two-step login with a short-lived pending token, secret encrypted at rest (AES-256-GCM), hashed recovery codes, protected deactivation (password + code). Reserved to email/password accounts.
- **Member(s):** jodde

#### Tournament system (Minor)

- **Implementation:** 4 or 8 players, server-side bracket (who plays whom, in which order), third-place match, walkovers; results stored in the database.
- **Member(s):** ankim

#### Gamification (Minor)

- **Implementation:** XP and levels, 12 achievements, XP leaderboard; stored in the database and shown with progress bars and an end-of-game rewards summary.
- **Member(s):** rafeger

#### Spectator mode (Minor) 

- **Implementation:** during a tournament, the players of the room watch the current duel live. To claim the module: check that any user can watch an ongoing game.
- **Member(s):** ankim

#### Standard user management (Major) 

- **Implementation:** editable profile, avatar upload with a default avatar, profile page; friends and online status in progress (#36).
- **Member(s):** rafeger (avatar), thhuynh (profile page), lzannis (profile API, friends)

#### Allow users to interact (Major)

- **Implementation:** basic chat scoped to the game room, profile pages, friends system — all three required.
- **Member(s):** thhuynh, jodde (chat), lzannis (friends)

#### Multiple languages (Minor) 

- **Implementation:** react-i18next, English / French / Korean (+ Persian), language switcher; all user-facing text must be translatable.
- **Member(s):** thhuynh, jodde

#### Right-to-left language support (Minor) 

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
  - [Social] Friends system and online status _(in progress)_

- **Challenges & solutions:** _(to complete)_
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

_Tools: Claude (Anthropic) — each member adds the tools they used._

| Area | How AI was used | Parts of the project |
| ---- | --------------- | -------------------- |
| **Planning** | Splitting the project into coherent tasks to create the GitHub issues, estimating and balancing the effort between members, and listing the expected outcome of each issue. Grouping the issues into **5 milestones, one per week**, so that the project progressed step by step in a logical order. | GitHub issues and milestones |
| **Research** | Writing summary notes on the technical knowledge needed before starting a task, and recommending documentation and articles to read (see [References](#references)). | Infrastructure, authentication, database, real-time, i18n |
| **Learning** | Testing the knowledge we had acquired by asking us questions, helping us work out the answers, and widening the topic to understand its stakes beyond the project itself (e.g. security trade-offs, alternatives to the chosen technology). | All modules, preparation of the evaluation |
| **Code review** | Pointing out blocking issues and omissions (bugs, security gaps, unhandled edge cases, subject requirements) and suggesting possible solutions, which the author then chose, adapted and implemented. | Pull requests before peer review |
| **Project follow-up** | Gathering the status of the project and of the remaining tasks; helping to identify priorities (merge order, modules to secure) and to make technical trade-offs. | Weekly follow-up, merge planning |
| **README** | Preparing summary material by collecting, from the Git history, the merged pull requests and the GitHub wiki, the work done by each developer. This produced a **working draft** that each developer then completed and amended according to their own work and knowledge. | Team Information, Modules, Individual Contributions, References |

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
