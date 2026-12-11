package com.example.poultry.aiintegration.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import com.example.poultry.iot.domain.SensorMetric;

public record AnomalyAnalysisResponse(String houseId, SensorMetric metric, double anomalyScore,
		List<Map<String, Object>> flags, Map<String, Object> evidence, List<String> evaluatedWindow,
		String baselineMethod, String modelName, String modelVersion, Instant generatedAt,
		List<Map<String, Object>> warnings) {

}
