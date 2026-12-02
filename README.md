# Smart Poultry
A single repository for the smart broiler farm system.

Read first: [`docs/README.md`](docs/README.md), then [`docs/00_PROJECT_GUIDE.md`](docs/00_PROJECT_GUIDE.md).

## Components
- [`services/backend`](services/backend) (Spring Boot/Maven)
- [`services/ai`](services/ai) (FastAPI/uv)
- [`apps/web`](apps/web) (React/TypeScript/npm)
- `apps/android` (Kotlin/Gradle)
- `apps/desktop` (Electron)
- [`iot`](iot) (ESP32/Wokwi)
- [`infra`](infra) (Docker Compose)
- [`data`](data) (manifests and synthetic data tooling)
- [`docs`](docs) (project source of truth)

## Run everything with Docker (recommended for the whole team)
Prerequisites: Docker + Docker Compose only. No Java/Node/Python needed on the host.

```bash
# 1. Create local env file (copy and adjust values)
cp infra/.env.example infra/.env

# 2. Build images and start all services (MySQL + backend + AI + web)
make up

# 3. Open
#   Web      -> http://localhost:5173
#   Backend  -> http://localhost:8080/api/v1/health
#   AI       -> http://localhost:8000/internal/v1/health
#   MySQL    -> localhost:3306

# Stop
make down
# Follow logs
make logs
```

`make up` builds images then runs `docker compose up -d`. If the `buildx` plugin is
missing, run `make build-images` first, then `make up`.

## Run per service (local development)
```bash
make infra-up     # MySQL only, in Docker
make backend-run  # :8080
make ai-run       # :8000
make web-run      # :5173
```

## Quality gates
```bash
make lint    # backend + ai + web
make test    # backend + ai + web
```

Use Git for version history. Maven manages only the Java backend; it is not the
whole-project manager. Docker Compose runs the full stack; the Makefile offers
common commands. Do not commit secrets, raw datasets, private farm data or model
weights. Only `infra/.env.example` is committed; `infra/.env` stays local.