# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Boggle web game with two independent npm projects (no root package.json): `client/` (React 19 + Vite + TypeScript SPA, deployed on Vercel) and `server/` (Express 5 + Socket.IO, TypeScript ESM, Dockerized). There are no tests configured in either project.

## Commands

Client (`cd client`):
- `npm run dev` — Vite dev server (http://localhost:5173)
- `npm run build` — `tsc -b && vite build`
- `npm run lint` — ESLint

Server (`cd server`):
- `npm run dev` — `tsx watch src/index.ts` (port from `PORT`, default 3000)
- `npm run build` / `npm start` — compile to `dist/` and run
- `npm run format` / `format:check` — Prettier (root `.prettierrc`: single quotes, semis, width 100)

The client connects to `VITE_SERVER_URL` (default `http://localhost:3000`). Server CORS origins are hard-coded in `server/src/index.ts` (twice: Express and Socket.IO) — update both when adding a domain. `GET /health` exists for health checks.

## Architecture

Two game modes share UI pieces but differ in where logic lives:

- **Local (`/`)**: single-player, fully client-side. `components/Game/Local`, `Boggle/Local`, `RoundResultModal/Local`. Words are validated against `client/public/word-list.txt`, loaded once into a `Set` by `WordListContext`.
- **Online (`/online`, lazy-loaded)**: multiplayer via Socket.IO. `components/*/Online` mirrors the Local components. The client also validates words against the word list before submitting; the server does not check the dictionary — it normalizes, dedupes and scores submissions (`server/src/utils/game.ts`, `GAME_CONFIG.SCORE_BY_LENGTH`).

When changing game rules or UI behavior, check whether the Local and Online variants both need the change.

### Server (`server/src`)

- **State is in-memory only** (`state/store.ts`): `games` (roomId → `Game`), `waitingPlayers` (roomId → socketId → `Player`), `socketRoomMap`. Restarting the server drops all rooms.
- `models/Game.ts` holds per-room state: players, rounds, board per round, per-round results, scoring totals, and reconnect grace-period timers.
- `socket/roomHandlers.ts` registers all socket events (join/rejoin/leave, start_game, begin_round, submit_words, restart, disconnect). Round lifecycle: `startRound` emits `round_start` and sets a `setTimeout` for `ROUND_SECONDS` plus `SUBMIT_GRACE_MS`, after which `settleRound` emits `round_result`. Timing is server-authoritative: clients build their countdown from `remainingMs` (`expiresAt` is on the server clock and only identifies the round), and late submissions are judged by server receive time.
- Game status machine: `GAME_STATUS` in `constants/config.ts` (lobby → round_in_progress → round_over → completed / cancelled). Tunables (board size, max players, rounds, round seconds) live in `GAME_CONFIG`.
- Disconnects don't remove a player immediately: `Game.beginGracePeriod` waits 60s before `removeSocketFromRoom` runs, and `rejoin_room` calls `restorePlayer` to cancel it. Admin role is reassigned when the admin leaves.

### Client socket layer

- `client/src/socket/client.ts` exports a single `socket` with `autoConnect: false`; connect/disconnect is managed by the online components.
- Reconnect identity: `utils/session.ts` stores `player_id`/`room_id` in localStorage plus an `owns_session` flag in sessionStorage (so a duplicated tab doesn't hijack the session) and the client emits `rejoin_room` with them.
- **Event names are duplicated** and must be kept in sync by hand: `server/src/constants/events.ts` (`EVENTS`) and `client/src/socket/events.ts` (`SOCKET_EVENTS`). Payload types are likewise duplicated in `server/src/types.ts` and `client/src/types/payload.ts`. Note the server `ERROR`/`WARNING` events map to the client's `ERROR_EVENT`/`WARNING_EVENT` — verify the string values match when touching them.
