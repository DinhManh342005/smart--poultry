package com.example.poultry.care.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.example.poultry.care.domain.CareSourceType;
import com.example.poultry.care.domain.WaterRecordEntity;

public record WaterRecordResponse(String id, String flockId, LocalDate recordDate, BigDecimal amount, String unit,
		CareSourceType sourceType, String notes, String recordedBy, Instant createdAt) {

	public static WaterRecordResponse from(WaterRecordEntity entity) {
		return new WaterRecordResponse(entity.getId(), entity.getFlockId(), entity.getRecordDate(), entity.getAmount(),
				entity.getUnit(), entity.getSourceType(), entity.getNotes(), entity.getRecordedBy(),
				entity.getCreatedAt());
	}

}
