package com.example.poultry.iot.service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import com.example.poultry.iot.domain.ReadingQuality;
import com.example.poultry.iot.domain.SensorMetric;

public interface TelemetryQueryService {

	List<SensorPoint> listNonStaleSeries(String houseId, SensorMetric metric, Instant from, Instant to, int maxPoints);

	List<LatestSensorSnapshot> listLatestNonStaleSensors(String houseId);

	record SensorPoint(Instant measuredAt, BigDecimal value, String unit, ReadingQuality quality) {
	}

	record LatestSensorSnapshot(SensorMetric metric, BigDecimal value, String unit, Instant measuredAt,
			ReadingQuality quality, String zoneId) {
	}

}
