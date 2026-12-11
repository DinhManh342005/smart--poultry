package com.example.poultry.audit.service;

import java.util.Map;

import com.example.poultry.audit.domain.AuditActorType;
import com.example.poultry.audit.domain.AuditOutcome;

public interface AuditPublisher {

	void recordAudit(AuditEventDraft draft);

	record AuditEventDraft(String actorId, AuditActorType actorType, String action, String resourceType,
			String resourceId, Map<String, Object> beforeState, Map<String, Object> afterState, AuditOutcome outcome,
			String errorMessage) {
	}

}
