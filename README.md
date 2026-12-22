# VoyaGo User Service

[![CI](https://github.com/rezinsaleem/VoyaGo-User-Service/actions/workflows/ci.yml/badge.svg)](https://github.com/rezinsaleem/VoyaGo-User-Service/actions/workflows/ci.yml)

Accounts and identity: OTP sign-up (codes in Redis), email/password and Google login, profiles, ID verification, and admin user management. Issues access and refresh tokens.

It is a gRPC service (contract in [`proto/`](proto/)) that the
[API Gateway](https://github.com/rezinsaleem/VoyaGo-ApiGateway) calls. Architecture, the
full stack and the roadmap are documented in
[VoyaGo-Infra](https://github.com/rezinsaleem/VoyaGo-Infra).

## Run locally

Needs: MongoDB and Redis.

```bash
cp .env.example .env   # see comments in the file
npm install
npm run dev            # gRPC on 0.0.0.0:50001
```

| Script                                  | What it does                                |
| --------------------------------------- | ------------------------------------------- |
| `npm run dev`                           | Watch mode with tsx                         |
| `npm run build` / `npm start`           | Compile to `dist/` / run the compiled build |
| `npm run typecheck` · `lint` · `format` | Type check, ESLint, Prettier                |
| `npm test`                              | Vitest suite (see below)                    |

The service validates its environment at startup and exits with a list of anything that is
missing or invalid.

## Tests

```bash
MONGO_TEST_URL=mongodb://localhost:27017 REDIS_TEST_URL=redis://localhost:6379 npm test
```

Integration tests use a real MongoDB and Redis (their own database and Redis DB 15; mail is captured, not sent). Covers OTP single use, purpose separation, lockout and expiry; hashed single-use reset tokens; sign-up, login without email enumeration, blocked accounts and the full password reset.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs type check, lint, format check,
tests against MongoDB and Redis service containers, build and a Docker image build on every push and pull request.
