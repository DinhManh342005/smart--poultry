package com.example.poultry.audit.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.audit.domain.AuditActorType;
import com.example.poultry.audit.domain.AuditLogEntity;
import com.example.poultry.audit.domain.AuditOutcome;

public record AuditLogResponse(String id, String actorId, AuditActorType actorType, String action, String resourceType,
		String resourceId, String correlationId, Map<String, Object> beforeState, Map<String, Object> afterState,
		AuditOutcome outcome, String errorMessage, Instant createdAt) {

	public static AuditLogResponse from(AuditLogEntity entity) {
		return new AuditLogResponse(entity.getId(), entity.getActorId(), entity.getActorType(), entity.getAction(),
				entity.getResourceType(), entity.getResourceId(), entity.getCorrelationId(), entity.getBeforeState(),
				entity.getAfterState(), entity.getOutcome(), entity.getErrorMessage(), entity.getCreatedAt());
	}

}
