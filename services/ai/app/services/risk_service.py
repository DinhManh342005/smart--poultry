"""Risk evaluation service."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from app.core.config import settings
from app.core.errors import InferenceError, ModelNotLoadedError
from app.core.logging import get_logger
from app.pipelines.risk.aggregator import evaluate_risk
from app.schemas.common import WarningInfo
from app.schemas.risk import RiskRequest, RiskResponse
from app.services.model_registry import model_registry

logger = get_logger("risk_service")


class RiskService:
    """Orchestrates risk evaluation (AI-RISK-01) and recommendations (AI-REC-01)."""

    async def evaluate(self, request: RiskRequest) -> RiskResponse:
        """Evaluate aggregated risk level and generate safety-constrained recommendations."""
        request_id = str(uuid.uuid4())

        try:
            risk_result, used_fallback = evaluate_risk(request)
            warnings: list[WarningInfo] = []
            if used_fallback:
                warnings.append(
                    WarningInfo(
                        code="FALLBACK_THRESHOLDS_USED",
                        message=(
                            "House-specific threshold_config was not provided for one or more "
                            f"metrics; fallback version={settings.fallback_threshold_version} "
                            f"({settings.fallback_threshold_source}) was applied"
                        ),
                    )
                )

            return RiskResponse(
                request_id=request_id,
                task_type="RISK",
                model_name=model_registry.get_name("risk"),
                model_version=model_registry.get_version("risk"),
                generated_at=datetime.now(UTC),
                result_schema_version="1.0",
                result=risk_result,
                warnings=warnings,
            )
        except (ModelNotLoadedError, InferenceError):
            raise
        except Exception as exc:
            logger.error(f"Risk evaluation failed: {exc}", exc_info=True)
            raise InferenceError(str(exc), "rule_based_risk", request_id) from exc


risk_service = RiskService()
