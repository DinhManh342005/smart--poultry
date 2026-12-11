package com.example.poultry.aiintegration.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import com.example.poultry.iot.domain.SensorMetric;

public record ForecastAnalysisResponse(String houseId, SensorMetric metric, int horizonMinutes, Instant targetTime,
		int horizonSeconds, double value, Double uncertainty, List<Map<String, Object>> forecasts,
		Map<String, Object> baselineComparison, String modelName, String modelVersion, Instant generatedAt,
		List<Map<String, Object>> warnings) {

}
