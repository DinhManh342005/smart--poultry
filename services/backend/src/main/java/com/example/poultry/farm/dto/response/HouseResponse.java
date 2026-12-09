package com.example.poultry.farm.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

import com.example.poultry.farm.domain.HouseEntity;
import com.example.poultry.farm.domain.HouseOrientation;
import com.example.poultry.farm.domain.HouseStatus;

public record HouseResponse(String id, String farmId, String farmCode, String farmName, String code, String name,
		int capacity, BigDecimal areaSqm, BigDecimal lengthM, BigDecimal widthM, BigDecimal heightM,
		HouseOrientation orientation, HouseStatus status, Instant createdAt, Instant updatedAt) {

	public static HouseResponse from(HouseEntity entity, String farmCode, String farmName) {
		return new HouseResponse(entity.getId(), entity.getFarmId(), farmCode, farmName, entity.getCode(),
				entity.getName(), entity.getCapacity(), entity.getAreaSqm(), entity.getLengthM(), entity.getWidthM(),
				entity.getHeightM(), entity.getOrientation(), entity.getStatus(), entity.getCreatedAt(),
				entity.getUpdatedAt());
	}

}
