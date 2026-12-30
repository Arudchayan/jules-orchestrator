# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Sunset] - 2026-12-30

### Changed

- Project sunset: Jules AI was discontinued, so the repository is now published publicly as an open-source historical reference under the MIT license. No active maintenance, support, or security updates are provided.

## [Unreleased]

### Security

- Refuse `E2E_BYPASS_AUTH` in `NODE_ENV=production` unless `ALLOW_INSECURE_AUTH_BYPASS=true` (local Docker only).
- Upgrade Next.js to 16.3.3 (clears production `npm audit` high findings).
- Stop injecting server `JULES_API_KEY` into the browser via `EnvInit` (ADR-002).
- Require `INTEGRATION_CONFIG_ENCRYPTION_KEY` when `NODE_ENV=production`.
- Rate-limit `/api/auth/register` and `/api/telemetry/events`; do not persist unauthenticated telemetry.
- Sanitize markdown link schemes (`http`/`https`/`mailto`/relative only).
- Clear high-severity `npm audit` findings via dependency bumps and `overrides` for `postcss` / `deepmerge-ts` / `flatted`.

### Added

- `npm run setup` bootstrap for local `.env` encryption key generation.
- Docker Compose local stack (`Dockerfile`, `docker-compose.yml`) with documented local-only auth bypass.
- GitHub issue and pull request templates, `SUPPORT.md`, `NOTICE`, `.nvmrc`.
- Direct `eslint-plugin-react` dep (react-hooks comes transitively via `eslint-config-next`) so lint resolves on clean installs.
- CI `npm audit --audit-level=high` gate.

## [0.1.0] - 2026-08-01

### Added

- Initial open-source release of the Jules fleet triage console (Month 1 scope).
