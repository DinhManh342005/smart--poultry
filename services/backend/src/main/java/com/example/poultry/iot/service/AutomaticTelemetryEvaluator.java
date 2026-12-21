package com.example.poultry.iot.service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import com.example.poultry.iot.domain.ReadingQuality;
import com.example.poultry.iot.domain.SensorMetric;

/**
 * Decouples TelemetryService (iot module) from the AUTOMATIC control engine (control
 * module) while allowing synchronous evaluation right after telemetry ingestion.
 */
public interface AutomaticTelemetryEvaluator {

	void evaluateOnTelemetry(String houseId, String reportingDeviceId, List<IngestedReading> readings,
			Instant evaluatedAt);

	record IngestedReading(SensorMetric metric, BigDecimal value, String unit, ReadingQuality quality, String zoneId,
			Instant measuredAt) {
	}

}
