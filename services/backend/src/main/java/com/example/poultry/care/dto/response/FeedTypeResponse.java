package com.example.poultry.care.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

import com.example.poultry.care.domain.FeedStage;
import com.example.poultry.care.domain.FeedTypeEntity;

public record FeedTypeResponse(String id, String code, String name, String description, String unit,
		BigDecimal proteinPercent, BigDecimal energyKcalKg, FeedStage stage, boolean active, Instant createdAt) {

	public static FeedTypeResponse from(FeedTypeEntity entity) {
		return new FeedTypeResponse(entity.getId(), entity.getCode(), entity.getName(), entity.getDescription(),
				entity.getUnit(), entity.getProteinPercent(), entity.getEnergyKcalKg(), entity.getStage(),
				entity.isActive(), entity.getCreatedAt());
	}

}
