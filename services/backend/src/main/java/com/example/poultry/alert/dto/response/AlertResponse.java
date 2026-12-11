package com.example.poultry.alert.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.alert.domain.AlertEntity;
import com.example.poultry.alert.domain.AlertSeverity;
import com.example.poultry.alert.domain.AlertStatus;
import com.example.poultry.alert.domain.AlertType;

public record AlertResponse(String id, AlertType alertType, AlertSeverity severity, String houseId, String flockId,
		String deviceId, String title, String description, Map<String, Object> evidence, String deduplicationKey,
		AlertStatus status, String acknowledgedBy, Instant acknowledgedAt, String resolvedBy, Instant resolvedAt,
		String dismissedBy, Instant dismissedAt, Instant createdAt, Instant updatedAt) {

	public static AlertResponse from(AlertEntity entity) {
		return new AlertResponse(entity.getId(), entity.getAlertType(), entity.getSeverity(), entity.getHouseId(),
				entity.getFlockId(), entity.getDeviceId(), entity.getTitle(), entity.getDescription(),
				entity.getEvidence(), entity.getDeduplicationKey(), entity.getStatus(), entity.getAcknowledgedBy(),
				entity.getAcknowledgedAt(), entity.getResolvedBy(), entity.getResolvedAt(), entity.getDismissedBy(),
				entity.getDismissedAt(), entity.getCreatedAt(), entity.getUpdatedAt());
	}

}
