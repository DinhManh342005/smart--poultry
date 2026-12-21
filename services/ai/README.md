# Smart Poultry AI Service

AI Service for computer vision, time-series analysis, and risk evaluation in poultry farming.

## Quick Start

### Prerequisites
- Python 3.12+
- uv (recommended) or pip
- NVIDIA GPU (optional, for faster inference)

### Installation

```bash
# Using uv (recommended)
cd services/ai
uv sync

# Or using pip
pip install -e ".[dev]"
```

### Configuration

Copy `.env.example` to `.env` and adjust:

```bash
cp .env.example .env
```

Key settings:
- `YOLO_MODEL_PATH`: Path to specialized chicken YOLO weights (default: `./artifacts/models/chicken_yolov11s.pt`, auto-fetched from `IceKhoffi/chicken-object-detection-yolov11s` when `AUTO_DOWNLOAD_MODELS=true`)
- `CHRONOS_MODEL_ID`: Zero-shot forecasting foundation model (default: `amazon/chronos-bolt-tiny`)
- `AI_SERVICE_PORT` / `SERVICE_PORT`: Service port (default: `8001`)
- `DEVICE`: `auto`, `cuda`, or `cpu` (default: `auto`)

### Run Service

```bash
# Development
uv run uvicorn app.main:app --reload --port 8001

# Production
uv run uvicorn app.main:app --host 0.0.0.0 --port 8001
```

### API Endpoints

All endpoints under `/internal/v1/`:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/vision/detect` | POST | Chicken detection & region distribution |
| `/timeseries/anomaly` | POST | Sensor anomaly detection |
| `/timeseries/forecast` | POST | Temperature/humidity forecast |
| `/risk/evaluate` | POST | Risk evaluation & recommendations |

### Request/Response Examples

#### Vision Detection
```bash
curl -X POST http://localhost:8001/internal/v1/vision/detect \
  -H "Content-Type: application/json" \
  -d '{
    "job_id": "job-123",
    "media_url": "https://example.com/chicken-house.jpg",
    "confidence_threshold": 0.25,
    "region_config": [
      {"region_id": "left", "name": "Left Zone", "rect": [0.1, 0.5, 0.3, 0.8]},
      {"region_id": "center", "name": "Center Zone", "rect": [0.35, 0.5, 0.3, 0.8]},
      {"region_id": "right", "name": "Right Zone", "rect": [0.65, 0.5, 0.3, 0.8]}
    ]
  }'
```

#### Anomaly Detection
```bash
curl -X POST http://localhost:8001/internal/v1/timeseries/anomaly \
  -H "Content-Type: application/json" \
  -d '{
    "house_id": "house-1",
    "metric": "TEMPERATURE",
    "series": [
      {"measured_at": "2026-12-01T10:00:00Z", "value": 28.5},
      {"measured_at": "2026-12-01T10:01:00Z", "value": 28.7},
      ...
    ],
    "sensitivity": 0.95
  }'
```

#### Forecast
```bash
curl -X POST http://localhost:8001/internal/v1/timeseries/forecast \
  -H "Content-Type: application/json" \
  -d '{
    "house_id": "house-1",
    "metric": "TEMPERATURE",
    "horizon_minutes": 10,
    "history": [
      {"measured_at": "2026-12-01T09:00:00Z", "value": 28.5},
      ...
    ]
  }'
```

#### Risk Evaluation
```bash
curl -X POST http://localhost:8001/internal/v1/risk/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "house_id": "house-1",
    "sensor_values": [
      {"metric": "TEMPERATURE", "value": 32.5, "unit": "Cel", "measured_at": "2026-12-01T10:15:00Z"},
      {"metric": "HUMIDITY", "value": 78.0, "unit": "%", "measured_at": "2026-12-01T10:15:00Z"}
    ],
    "forecasts": [
      {"metric": "TEMPERATURE", "horizon_minutes": 10, "predicted_value": 33.2, "trend": "RISING", "confidence": 0.85}
    ],
    "region_observations": [
      {"region_id": "left", "region_name": "Left", "chicken_count": 150, "density_ratio": 0.6, "distribution_uniformity": 0.4}
    ],
    "flock_age_days": 25
  }'
```

## Project Structure

```
services/ai/
├── app/
│   ├── main.py                 # FastAPI app entry point
│   ├── api/                    # HTTP routers
│   │   ├── health.py
│   │   ├── vision.py
│   │   ├── timeseries.py
│   │   └── risk.py
│   ├── schemas/                # Pydantic models (request/response)
│   │   ├── common.py
│   │   ├── vision.py
│   │   ├── timeseries.py
│   │   └── risk.py
│   ├── services/               # Business logic orchestration
│   │   ├── vision_service.py
│   │   ├── timeseries_service.py
│   │   ├── risk_service.py
│   │   └── model_registry.py
│   ├── pipelines/              # Pure algorithm functions
│   │   ├── vision/
│   │   │   ├── detector.py
│   │   │   ├── region_mapper.py
│   │   │   └── frame_sampler.py
│   │   ├── anomaly/
│   │   │   ├── rule_baseline.py
│   │   │   └── statistical.py
│   │   ├── forecasting/
│   │   │   ├── persistence.py
│   │   │   └── moving_average.py
│   │   └── risk/
│   │       ├── aggregator.py
│   │       └── recommender.py
│   ├── models/                 # Model loading/versioning
│   ├── evaluation/             # Evaluation scripts
│   └── core/                   # Config, errors, logging
├── tests/                      # Unit & integration tests
├── scripts/                    # CLI evaluation scripts
├── artifacts/                  # Models, eval data (NOT in git)
├── pyproject.toml
├── uv.lock
└── README.md
```

## Development

### Code Quality

```bash
# Format
uv run ruff format .

# Lint
uv run ruff check .

# Type check (optional)
uv run pyright app/
```

### Testing

```bash
# All tests
uv run pytest

# Unit tests only (no GPU)
uv run pytest -m "not gpu"

# With coverage
uv run pytest --cov=app --cov-report=term-missing
```

### Model Development

1. Place model weights in `artifacts/models/`
2. Update `YOLO_MODEL_PATH` in `.env`
3. Run evaluation scripts in `scripts/`

## Evaluation

### Vision Evaluation
```bash
uv run python scripts/evaluate_vision.py \
  --data-dir artifacts/eval_data/vision \
  --model-path artifacts/models/chicken_yolov11s.pt \
  --output artifacts/eval_results/vision_metrics.json
```

### Anomaly & Forecasting Evaluation
```bash
uv run python scripts/generate_synthetic_sensor_data.py --days 2

uv run python scripts/evaluate_forecast.py \
  --data-dir artifacts/eval_data/timeseries \
  --metric TEMPERATURE \
  --output artifacts/eval_results/forecast_temperature_metrics.json

uv run python scripts/evaluate_anomaly.py \
  --data-dir artifacts/eval_data/timeseries \
  --metric TEMPERATURE \
  --output artifacts/eval_results/anomaly_temperature_metrics.json
```

## Deployment

### Docker

```dockerfile
FROM python:3.12-slim

WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN pip install uv && uv sync --frozen

COPY app/ ./app/
COPY artifacts/models/ ./artifacts/models/

EXPOSE 8001
CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `SERVICE_PORT` | 8001 | Service port |
| `LOG_LEVEL` | INFO | Logging level |
| `YOLO_MODEL_PATH` | (auto) | Tùy chọn: ghi đè đường dẫn `.pt`. Mặc định tự tìm `chicken_yolov11s_finetuned.pt` → `chicken_yolov11s.pt` (tự tải từ HF nếu `AUTO_DOWNLOAD_MODELS=true`) → `mock` |
| `AUTO_DOWNLOAD_MODELS` | true (trong Compose) | Tự tải `chicken_yolov11s.pt` nếu máy chưa có sẵn file `.pt` local |
| `DEVICE` | auto | cuda/cpu/auto |
| `MAX_IMAGE_SIZE` | 1280 | Max image dimension |
| `DEFAULT_FORECAST_HORIZON_MIN` | 10 | Default forecast horizon |

## Data Governance

- All model artifacts in `artifacts/models/` are **NOT committed to git**
- Evaluation data in `artifacts/eval_data/` is **NOT committed to git**
- Dataset metadata must be recorded per AI_SPECIFICATION.md section 5
- Model versions tracked in `model_registry.py`

## Contract

Internal API contract defined in:
- `docs/contracts/api/API_CONTRACT.md` (section 4)
- Pydantic schemas in `app/schemas/`

Response envelope includes:
- `request_id` - for traceability
- `model_name`, `model_version` - model identification
- `generated_at` - ISO-8601 timestamp
- `result_schema_version` - schema versioning
- `warnings` - structured limitations