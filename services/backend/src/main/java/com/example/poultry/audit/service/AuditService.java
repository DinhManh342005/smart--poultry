package com.example.poultry.audit.service;

import java.util.ArrayList;
import java.util.List;

import com.example.poultry.audit.domain.AuditLogEntity;
import com.example.poultry.audit.dto.response.AuditLogResponse;
import com.example.poultry.audit.repository.AuditLogRepository;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.common.web.CorrelationIdFilter;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.MDC;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService implements AuditPublisher {

	private final AuditLogRepository auditLogRepository;

	public AuditService(AuditLogRepository auditLogRepository) {
		this.auditLogRepository = auditLogRepository;
	}

	@Override
	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void recordAudit(AuditEventDraft draft) {
		String correlationId = trimMax(MDC.get(CorrelationIdFilter.MDC_KEY), 36);
		String safeActorId = (draft.actorId() != null && draft.actorId().length() <= 36) ? draft.actorId() : null;
		String safeResourceId = trimMax(draft.resourceId(), 36);
		String safeAction = trimMax(draft.action(), 100);
		String safeResourceType = trimMax(draft.resourceType(), 100);

		AuditLogEntity entity = new AuditLogEntity(UuidV7Generator.generate(), safeActorId, draft.actorType(),
				safeAction == null ? "UNKNOWN" : safeAction, safeResourceType == null ? "UNKNOWN" : safeResourceType,
				safeResourceId, correlationId, draft.beforeState(), draft.afterState(), draft.outcome(),
				draft.errorMessage(), null, null);
		this.auditLogRepository.save(entity);
	}

	@Transactional(readOnly = true)
	public PageResponse<AuditLogResponse> listAuditLogs(String actorId, String resourceType, String action,
			Pageable pageable) {
		Specification<AuditLogEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (actorId != null && !actorId.isBlank()) {
				predicates.add(cb.equal(root.get("actorId"), actorId.trim()));
			}
			if (resourceType != null && !resourceType.isBlank()) {
				predicates.add(cb.equal(root.get("resourceType"), resourceType.trim()));
			}
			if (action != null && !action.isBlank()) {
				predicates.add(cb.equal(root.get("action"), action.trim()));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};
		return PageResponse.from(this.auditLogRepository.findAll(spec, pageable).map(AuditLogResponse::from));
	}

	private String trimMax(String raw, int maxLen) {
		if (raw == null || raw.isBlank()) {
			return null;
		}
		String trimmed = raw.trim();
		return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
	}

}
