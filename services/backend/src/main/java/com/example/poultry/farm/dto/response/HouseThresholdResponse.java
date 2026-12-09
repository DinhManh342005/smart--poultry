package com.example.poultry.farm.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

import com.example.poultry.farm.domain.HouseThresholdEntity;
import com.example.poultry.farm.domain.ThresholdMetric;

public record HouseThresholdResponse(String id, String houseId, ThresholdMetric metric, BigDecimal minNormal,
		BigDecimal maxNormal, BigDecimal minAttention, BigDecimal maxAttention, BigDecimal minCritical,
		BigDecimal maxCritical, String unit, Instant updatedAt) {

	public static HouseThresholdResponse from(HouseThresholdEntity entity) {
		return new HouseThresholdResponse(entity.getId(), entity.getHouseId(), entity.getMetric(),
				entity.getMinNormal(), entity.getMaxNormal(), entity.getMinAttention(), entity.getMaxAttention(),
				entity.getMinCritical(), entity.getMaxCritical(), entity.getUnit(), entity.getUpdatedAt());
	}

}
