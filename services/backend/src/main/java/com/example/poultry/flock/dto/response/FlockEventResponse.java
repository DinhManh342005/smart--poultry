package com.example.poultry.flock.dto.response;

import java.time.Instant;

import com.example.poultry.flock.domain.FlockEventEntity;
import com.example.poultry.flock.domain.FlockEventType;
import com.example.poultry.flock.domain.FlockSourceType;

public record FlockEventResponse(String id, String flockId, FlockEventType eventType, int quantity, Instant occurredAt,
		String reason, FlockSourceType sourceType, String performedBy, Instant createdAt) {

	public static FlockEventResponse from(FlockEventEntity entity) {
		return new FlockEventResponse(entity.getId(), entity.getFlockId(), entity.getEventType(), entity.getQuantity(),
				entity.getOccurredAt(), entity.getReason(), entity.getSourceType(), entity.getPerformedBy(),
				entity.getCreatedAt());
	}

}
