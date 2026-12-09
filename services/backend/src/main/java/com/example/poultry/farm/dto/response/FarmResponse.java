package com.example.poultry.farm.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

import com.example.poultry.farm.domain.FarmEntity;
import com.example.poultry.farm.domain.FarmStatus;

public record FarmResponse(String id, String code, String name, String address, BigDecimal latitude,
		BigDecimal longitude, FarmStatus status, Instant createdAt, Instant updatedAt) {

	public static FarmResponse from(FarmEntity entity) {
		return new FarmResponse(entity.getId(), entity.getCode(), entity.getName(), entity.getAddress(),
				entity.getLatitude(), entity.getLongitude(), entity.getStatus(), entity.getCreatedAt(),
				entity.getUpdatedAt());
	}

}
