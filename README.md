# Kooper

Kooper was a web app where people picked a ready-made AI agent for a job (writing a press release, planning an event, drafting a sales email) and worked with it in a chat. Users could also add friends, run group chats and keep a history of every session. I built it on my own between July 2025 and April 2026. The product is no longer running, and this repository is the code.

## What's in here

The repo is an Nx monorepo with two Angular front ends and five NestJS services, all written in TypeScript.

```
client (Angular + Material) ─┐                     ┌─ auth-service        accounts, Google sign-in, email verification,
admin-panel (Angular)       ─┤                     │                      friends, real-time chat over Socket.IO
                             ├──► api-gateway ─────┼─ agent-service       the agent library: search and categories
                             │    (HTTP + WebSocket│
                             │     proxy, JWT)     ├─ generation-service  sends prompts to the LLM provider
                             │                     └─ content-service     saved sessions and message history
                                                         │
                                                    PostgreSQL (TypeORM)
```

- **client:** agent library with search and category filters, an agent workspace, one-to-one and group chat, chat history, friends, settings, and terms and privacy pages. It sets SEO tags per route.
- **admin-panel:** user management, chat moderation and an audit log.
- **api-gateway:** the single entry point. It checks JWTs, routes HTTP requests to each service and proxies the chat WebSocket, so the browser only ever talks to one origin.
- **auth-service:** sign-up with email verification, Google sign-in, bcrypt password hashing and JWT issuing. It also runs the chat gateway: rooms, typing indicators, read receipts, editing, deleting and reactions.
- **agent-service:** serves the 17 agent definitions in `agent-service/src/agents.json`, across categories like marketing, SEO, HR and sales.
- **generation-service:** turns an agent's instructions and the user's input into a request to the LLM provider and returns the result.
- **content-service:** stores sessions and messages in PostgreSQL.
- **shared-interfaces:** the TypeScript types shared by all of the above.

Each service has an e2e project set up next to it (`*-e2e`, Jest for the services and Playwright for the client). They only contain smoke tests so far.

## Running it locally

You need Node 18+, npm and PostgreSQL, or Docker.

```bash
npm install
cp env.production.example .env   # then fill in your own values
npm run setup
```

With Docker:

```bash
docker compose up --build
```

Run one service with Nx, for example `npx nx serve api-gateway` or `npx nx serve client`.

All configuration comes from environment variables, and [ENVIRONMENT.md](ENVIRONMENT.md) lists them. No credentials are included in this repository. No admin account is created unless you set `ADMIN_USERNAME` and `ADMIN_PASSWORD`.

## Stack

Angular 20 with Angular Material, NestJS, TypeORM, PostgreSQL, Socket.IO, Passport JWT, Google sign-in, Nodemailer, Nx, Docker and nginx.
