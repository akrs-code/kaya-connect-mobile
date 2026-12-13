# KayaConnect

KayaConnect is a role-based opportunity marketplace. Users can publish and discover opportunities, apply, agree on an engagement, communicate, record payment acknowledgement, and review completed work. Administrators provide moderation, account governance, and audit oversight.

## Documentation

- [Complete technical documentation](docs/project-documentation.md)
- [System architecture](docs/system-architecture.md)
- [Requirements and test traceability](docs/requirements-test-traceability.md)
- [Operations runbook](docs/operations-runbook.md)
- [API test requirements](docs/api-test-requirements.md)
- [Mobile QA checklist](docs/mobile-qa-checklist.md)

## Repository layout

```text
api/       NestJS REST API, MongoDB models, services, and Jest tests
client/    Expo/React Native application for Android, iOS, and web
docs/      Architecture, QA, operations, privacy, and traceability documents
output/    Generated diagrams and presentation assets
```

## Quick start

### API

```bash
cd api
npm install
cp .env.example .env
npm run seed
npm run start:dev
```

The API runs at `http://localhost:5000/api/v1`, Swagger UI is available at `http://localhost:5000/docs`, and the health endpoint is `http://localhost:5000/api/v1/health`.

### Client

```bash
cd client
npm install
npx expo start
```

Set `EXPO_PUBLIC_API_URL` when the API is not reachable through the default local development address.

### Docker Compose

```bash
cp api/.env.example api/.env
docker compose up --build
```

The Compose stack provides MongoDB, the API, and the Expo web bundle. Never commit `.env` files or production secrets.

## APK builds

Pushes to `main` and manual workflow runs trigger `.github/workflows/android-apk.yml`. The workflow uses the EAS `preview` profile, downloads the generated Android APK, and publishes it under the workflow run's **Artifacts** section.

Before using the workflow, add an `EXPO_TOKEN` repository secret with permission to build the configured EAS project. The APK artifact is retained by GitHub Actions for 14 days.
