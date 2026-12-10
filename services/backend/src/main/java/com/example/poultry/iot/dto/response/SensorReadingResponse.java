package com.example.poultry.iot.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

import com.example.poultry.iot.domain.ReadingQuality;
import com.example.poultry.iot.domain.SensorMetric;
import com.example.poultry.iot.domain.SensorReadingEntity;
import com.example.poultry.iot.domain.TelemetrySourceType;

public record SensorReadingResponse(String id, String deviceId, String deviceCode, String houseId, String zoneId,
		SensorMetric metric, BigDecimal value, String unit, Instant measuredAt, Instant receivedAt,
		ReadingQuality qualityStatus, TelemetrySourceType sourceType) {

	public static SensorReadingResponse from(SensorReadingEntity entity, String deviceCode) {
		return new SensorReadingResponse(entity.getId(), entity.getDeviceId(), deviceCode, entity.getHouseId(),
				entity.getZoneId(), entity.getMetric(), entity.getValue(), entity.getUnit(), entity.getMeasuredAt(),
				entity.getReceivedAt(), entity.getQualityStatus(), entity.getSourceType());
	}

}
