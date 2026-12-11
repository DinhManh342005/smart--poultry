package com.example.poultry.aiintegration.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record RiskEvaluationResponse(String houseId, String flockId, Integer flockAgeDays, String flockStage,
		String level, List<Map<String, Object>> evidence, List<Map<String, Object>> recommendations,
		Map<String, Object> contributingFactors, String ruleVersion, String modelName, String modelVersion,
		Instant generatedAt, List<Map<String, Object>> warnings) {

}
