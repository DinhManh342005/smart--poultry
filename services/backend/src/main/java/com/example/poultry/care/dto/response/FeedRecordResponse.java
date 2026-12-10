package com.example.poultry.care.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.example.poultry.care.domain.CareSourceType;
import com.example.poultry.care.domain.FeedRecordEntity;

public record FeedRecordResponse(String id, String flockId, String feedTypeId, String feedTypeName,
		LocalDate recordDate, BigDecimal amount, String unit, CareSourceType sourceType, String notes,
		String recordedBy, Instant createdAt) {

	public static FeedRecordResponse from(FeedRecordEntity entity, String feedTypeName) {
		return new FeedRecordResponse(entity.getId(), entity.getFlockId(), entity.getFeedTypeId(), feedTypeName,
				entity.getRecordDate(), entity.getAmount(), entity.getUnit(), entity.getSourceType(), entity.getNotes(),
				entity.getRecordedBy(), entity.getCreatedAt());
	}

}
