"""Risk evaluation service."""

from datetime import datetime
from typing import List
import uuid
import logging

from app.schemas.risk import RiskRequest, RiskResponse, RiskResult
from app.schemas.common import BaseAIResponse, WarningInfo
from app.pipelines.risk.aggregator import evaluate_risk
from app.pipelines.risk.recommender import get_recommendations_for_evidence
from app.services.model_registry import model_registry
from app.core.errors import ModelNotLoadedError, InferenceError
from app.core.logging import get_logger

logger = get_logger("risk_service")


class RiskService:
    """Orchestrates risk evaluation and recommendation generation."""

    async def evaluate(self, request: RiskRequest) -> RiskResponse:
        """Evaluate risk level and generate recommendations."""
        request_id = str(uuid.uuid4())

        try:
            # Core risk evaluation
            risk_result = evaluate_risk(request)

            # Enhance recommendations using recommender module
            enhanced_recs = get_recommendations_for_evidence(
                evidence=risk_result.evidence,
                risk_level=risk_result.level,
                flock_age_days=request.flock_age_days,
            )

            # Merge: keep aggregator's recommendations as primary, add any missing from recommender
            existing_codes = {r.action_code for r in risk_result.recommendations}
            for rec in enhanced_recs:
                if rec.action_code not in existing_codes:
                    risk_result.recommendations.append(rec)

            return RiskResponse(
                request_id=request_id,
                task_type="RISK",
                model_name="rule_based_risk",
                model_version=model_registry.get_version("risk"),
                generated_at=datetime.utcnow(),
                result_schema_version="1.0",
                result=risk_result,
                warnings=[],
            )

        except (ModelNotLoadedError, InferenceError):
            raise
        except Exception as e:
            logger.error(f"Risk evaluation failed: {e}", exc_info=True)
            raise InferenceError(str(e), "rule_based_risk", request_id)


risk_service = RiskService()