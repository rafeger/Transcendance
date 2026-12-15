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

### Configuration (`.env`)

Copy the example file and fill in the values:

```bash
cp .env.example .env
```

| Variable      | Description                | Example         |
| ------------- | -------------------------- | --------------- |
| `DB_HOST`     | Database host              | `db`            |
| `DB_NAME`     | Database name              | `transcendence` |
| `DB_USER`     | Database user              | `<user>`        |
| `DB_PASSWORD` | Database password          | 'openssl rand -hex 16'    (generate secret according to the security requirements)     |
| `JWT_SECRET`  | Secret used to sign tokens | 'openssl rand -base64 32' (generate secret according to the security requirements)     |
| `TWOFA_ENC_KEY`| TOTP secret               | 'openssl rand -base64 32'  (generate secret according to the security requirements)    |
| `OAUTH_CLIENT_ID`     | 42 app UID (provided by 42, never self-generated)         | `u-s4t2ud-...`
| `OAUTH_CLIENT_SECRET` | 42 app secret (provided by 42, never self-generated)      | `s-s4t2ud-…`                                  |



> ⚠️ Never commit the `.env` file. Only `.env.example` is versioned.
>
> ℹ️ There is no `OAUTH_REDIRECT_URI` variable: the 42 OAuth callback is derived automatically from the address you open in the browser. See **42 OAuth login (local & remote setup)** below.

### Installation & Run

```bash
# 1. Clone the repository
git clone git@github.com:rafeger/Transcendance.git
# 2. Configuration
cd Transcendance
cp .env.example .env #-> fill in variables in .env (JWT_PASSWORD and DB_PASSWORD at least) => see Configuration section
# 3. Run in production mode
make
# 4. Navigate the app
http:\\localhost:8443



 # 4. Open the app
# https://localhost:<port>
```
## Demo data
---------------------------------------------
| userName  | email             | password  |
|-----------|-------------------|-----------|
| paul      | paul@demo.local   | paul123   |
| tom       | tom@demo.local    | tom123    |
| christine | chris@demo.local  | chris123  |
| sherry    | sherry@demo.local | sherry123 |
---------------------------------------------
    
### 42 OAuth login (local & remote setup)

The OAuth callback URL is built automatically from the address you open in the browser, so the same build works on `localhost` or on a machine's IP. You only register a 42 application and set its credentials in `.env` — there is **no** `OAUTH_REDIRECT_URI` variable.

**For the default local setup (including a corrector running the app on the host machine), use `localhost`** and register `https://localhost:8443/api/auth/42/callback`.

1. **(Remote access only) Find the host machine's IP:**

   ```sh
   ip a        # e.g. 10.171.60.34
   ```

   For a local run, use `localhost` instead of the IP everywhere below.

2. **Register a 42 application** — intra → _Settings → API → Register a new app_:

   - **Name:** QUIZZARENA
   - **Description:** Quiz game for ft_transcendence
   - **Application type:** 42 Pedagogical Project
   - **Website:** `https://localhost:8443` (or `https://<MACHINE_IP>:8443`)
   - **Redirect URI:** `https://localhost:8443/api/auth/42/callback`
     _(42 allows several — also add `https://<MACHINE_IP>:8443/api/auth/42/callback` for remote access)_

3. **Set the credentials in `.env`** (map the 42 fields):

   | 42 intra field | `.env` variable       |
   | -------------- | --------------------- |
   | **UID**        | `OAUTH_CLIENT_ID`     |
   | **Secret**     | `OAUTH_CLIENT_SECRET` |

   > Do **not** add `OAUTH_REDIRECT_URI` — the callback is derived from the request host automatically.

4. **Start the app:**

   ```sh
   make
   ```

5. **Open the app and log in with 42:**

   ```
   https://localhost:8443        # local (default)
   https://<MACHINE_IP>:8443     # remote access
   ```

   Click **"Log in with 42"**, and accept the self-signed certificate warning if prompted.

> The `redirect_uri` sent must match a registered one **exactly** (scheme, host, port, path), otherwise 42 returns _"The redirect uri included is not valid."_ A machine's IP changes between sessions → update **both** the 42 app's Redirect URI and the address you open.

### Useful commands

- make 🚀 build and start the project
- make demo 🚀 build and start the project with demo data
- make dev 🚀 build and start the project in dev mod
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

| Login    | Role(s)                     | Responsibilities |
| -------- | --------------------------- | ---------------- |
| rafeger  | <PO / PM / Tech Lead / Dev> | <...>            |
| jodde    | <role>                      | <...>            |
| thhuynh  | <role>                      | <...>            |
| lzannis  | <role>                      | <...>            |
| ankim    | <role>                      | <...>            |

---

### Work organization

<!-- How tasks were split (by feature / by layer), sprint length, deadlines, meeting rhythm, code review policy... -->

- **Task distribution:** <...>
- **Meetings:** <frequency, format>
- **Git workflow:** <branching strategy, PR reviews, naming conventions>

### Tools

- **GitHub Issues / Projects** — task tracking, one issue per feature, assigned to a member

### Frontend

- <framework / language> — <why>

### Backend

- <framework / language> — <why>

### Database

- **<DBMS>** — <why this choice>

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
| Log in with 42     | Sign in / sign up through 42's OAuth 2.0; an existing account is linked by email | jodde |

---

## Modules

| Module             | Type        | Points  | Member(s) |
| ------------------ | ----------- | ------- | --------- |
| <Module name>      | Major       | 2       | <login>   |
| <Module name>      | Minor       | 1       | <login>   |
| <Module of choice> | Major/Minor | <2/1>   | <login>   |
| Remote authentication (OAuth 2.0 with 42) | Major | 2 | jodde |
| **Total**          |             | **<N>** |           |

### Module details

#### <Module name> (Major / Minor)

- **Why:** <justification — mandatory for "Modules of choice">
- **Implementation:** <how it was implemented>
- **Member(s):** <login>

#### Remote authentication — OAuth 2.0 with 42 (Major)

- **Why:** lets 42 users sign in without creating another password; authentication is delegated to a trusted provider (the school), so the app never handles their 42 password.
- **Implementation:** manual Authorization Code flow (no Passport). `GET /api/auth/42` generates a random `state` (short-lived cookie) and redirects to 42's `/oauth/authorize`. `GET /api/auth/42/callback` verifies `state` (CSRF protection), exchanges the `code` for an access token server-side (`x-www-form-urlencoded`), fetches the profile from `/v2/me`, then creates or links the account by the stable `fortytwoId` (email and username conflicts handled). It issues the same HttpOnly JWT session cookie as password login, so the rest of the app is unchanged. The `client_secret` stays server-side in `.env`; the flow runs over HTTPS.
- **Member(s):** jodde

<!-- Repeat for each module -->

---

## Routes and security
HTTP
{/api, GET} x non IDOR by design
{/api/ping, GET} x non IDOR by design
{/api/health, GET} x non IDOR by design
{/api/users/me, GET} x non IDOR by design
{/api/users/me, PATCH} x non IDOR by design
{/api/users/me/avatar, POST} x non IDOR by design
{/api/users/me/avatar, DELETE} x non IDOR by design
{/api/users, GET} => | lists all users | ⚠️ to test (data exposure) |
{/api/users/:username, GET} => | client-controlled object id (:username) | ⚠️ IDOR test — priority |
{/api/categories, GET} x non IDOR by design
{/api/auth/register, POST} x non IDOR by design
{/api/auth/login, POST} x non IDOR by design
{/api/auth/me, GET} x non IDOR by design
{/api/auth/logout, POST} x non IDOR by design
{/api/auth/42, GET} x non IDOR by design
{/api/auth/42/callback, GET} x non IDOR by design


WEBSOCKETS
\"chatMessage
\"session:sync
\"room:create
\"room:join
\"room:leave
\"room:ready
\"room:settings
\"room:start
\"answer:submit
\"room:rematch

## Individual Contributions

### rafeger

- **Contributed to:** <features / modules / components>
- **Challenges & solutions:** <...>

### thhuynh

- **Contributed to:** <...>
- **Challenges & solutions:** <...>

### jodde

- **Contributed to:**
  - [Infra] Docker Compose and Makefile: one-command launch
  - [Auth] Email + password sign-up and login (backend)
  - [Backend] Question selection service
  - [Security] Application-wide hardening (issue #31, in progress)
  - [Auth] OAuth 2.0 "Log in with 42"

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
    - account creation/linking by the stable `fortytwoId`; `passHash` made optional, and password login rejects accounts without one

### lzannis

- **Contributed to:** <...>
- **Challenges & solutions:** <...>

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

- [Open Trivia Database — API documentation](https://opentdb.com/api_config.php)
- [Docker documentation](https://docs.docker.com/)
- [Podman documentation](https://docs.podman.io/)
- <framework docs>
- <articles / tutorials>
