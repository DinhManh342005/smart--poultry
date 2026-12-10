package com.example.poultry.flock.dto.response;

import java.time.Instant;
import java.time.LocalDate;

import com.example.poultry.flock.domain.FlockEntity;
import com.example.poultry.flock.domain.FlockSourceType;
import com.example.poultry.flock.domain.FlockStage;
import com.example.poultry.flock.domain.FlockStatus;

public record FlockResponse(String id, String houseId, String code, String breedType, LocalDate startDate,
		int initialCount, int currentCount, int ageInDays, FlockStage developmentStage, FlockStatus status,
		FlockSourceType sourceType, String notes, Instant completedAt, Instant createdAt, Instant updatedAt) {

	public static FlockResponse from(FlockEntity entity, LocalDate referenceDate) {
		int ageInDays = entity.calculateAgeInDays(referenceDate);
		FlockStage stage = FlockStage.fromAgeInDays(ageInDays);
		return new FlockResponse(entity.getId(), entity.getHouseId(), entity.getCode(), entity.getBreedType(),
				entity.getStartDate(), entity.getInitialCount(), entity.getCurrentCount(), ageInDays, stage,
				entity.getStatus(), entity.getSourceType(), entity.getNotes(), entity.getCompletedAt(),
				entity.getCreatedAt(), entity.getUpdatedAt());
	}

}
