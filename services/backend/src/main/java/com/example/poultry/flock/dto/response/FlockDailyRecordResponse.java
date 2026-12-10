package com.example.poultry.flock.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.example.poultry.flock.domain.FlockDailyRecordEntity;
import com.example.poultry.flock.domain.FlockSourceType;

public record FlockDailyRecordResponse(String id, String flockId, LocalDate recordDate, int ageInDays, int currentCount,
		BigDecimal averageWeight, BigDecimal feedAmount, BigDecimal waterAmount, int mortalityCount, int cullCount,
		FlockSourceType sourceType, String notes, Instant createdAt) {

	public static FlockDailyRecordResponse from(FlockDailyRecordEntity entity) {
		return new FlockDailyRecordResponse(entity.getId(), entity.getFlockId(), entity.getRecordDate(),
				entity.getAgeInDays(), entity.getCurrentCount(), entity.getAverageWeightG(), entity.getFeedAmountKg(),
				entity.getWaterAmountL(), entity.getMortalityCount(), entity.getCullCount(), entity.getSourceType(),
				entity.getNotes(), entity.getCreatedAt());
	}

}
