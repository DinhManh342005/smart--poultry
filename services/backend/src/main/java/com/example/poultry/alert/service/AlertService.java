package com.example.poultry.alert.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import com.example.poultry.alert.config.AlertProperties;
import com.example.poultry.alert.domain.AlertEntity;
import com.example.poultry.alert.domain.AlertSeverity;
import com.example.poultry.alert.domain.AlertStatus;
import com.example.poultry.alert.dto.response.AlertResponse;
import com.example.poultry.alert.repository.AlertRepository;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.flock.service.FlockCatalogService;
import com.example.poultry.flock.service.FlockCatalogService.ActiveFlockContext;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AlertService implements AlertPublisher {

	private static final Logger log = LoggerFactory.getLogger(AlertService.class);

	private static final Set<AlertStatus> ACTIVE_STATUSES = EnumSet.of(AlertStatus.OPEN, AlertStatus.ACKNOWLEDGED,
			AlertStatus.IN_PROGRESS);

	private final AlertRepository alertRepository;

	private final AlertProperties alertProperties;

	private final FlockCatalogService flockCatalogService;

	private final HouseAccessService houseAccessService;

	public AlertService(AlertRepository alertRepository, AlertProperties alertProperties,
			FlockCatalogService flockCatalogService, HouseAccessService houseAccessService) {
		this.alertRepository = alertRepository;
		this.alertProperties = alertProperties;
		this.flockCatalogService = flockCatalogService;
		this.houseAccessService = houseAccessService;
	}

	@Override
	@Transactional
	public AlertResponse publishOrDeduplicate(AlertDraft draft) {
		Map<String, Object> normalizedEvidence = new LinkedHashMap<>();
		normalizedEvidence.put("schemaVersion", "1.0");
		if (draft.evidence() != null) {
			normalizedEvidence.putAll(draft.evidence());
		}

		String dedupKey = (draft.deduplicationKey() == null || draft.deduplicationKey().isBlank()) ? null
				: draft.deduplicationKey().trim();

		if (dedupKey != null) {
			Optional<AlertEntity> activeMatch = this.alertRepository
				.findFirstByDeduplicationKeyAndStatusInOrderByCreatedAtDesc(dedupKey, ACTIVE_STATUSES);
			if (activeMatch.isPresent()) {
				AlertEntity existing = activeMatch.get();
				existing.escalateIfHigher(draft.severity(), draft.title(), draft.description(), normalizedEvidence);
				this.alertRepository.save(existing);
				return AlertResponse.from(existing);
			}

			long cooldownSec = this.alertProperties.dedupCooldownSeconds();
			if (cooldownSec > 0) {
				Instant cutoff = Instant.now().minusSeconds(cooldownSec);
				Optional<AlertEntity> recentMatch = this.alertRepository
					.findFirstByDeduplicationKeyAndCreatedAtAfterOrderByCreatedAtDesc(dedupKey, cutoff);
				if (recentMatch.isPresent()) {
					return AlertResponse.from(recentMatch.get());
				}
			}
		}

		String resolvedFlockId = draft.flockId();
		if (resolvedFlockId == null && draft.houseId() != null && !draft.houseId().isBlank()) {
			resolvedFlockId = this.flockCatalogService.findActiveFlockContextByHouseId(draft.houseId())
				.map(ActiveFlockContext::flockId)
				.orElse(null);
		}

		String safeTitle = draft.title().length() > 255 ? draft.title().substring(0, 255) : draft.title();
		AlertEntity created = new AlertEntity(UuidV7Generator.generate(), draft.alertType(), draft.severity(),
				draft.houseId(), resolvedFlockId, draft.deviceId(), safeTitle, draft.description(), normalizedEvidence,
				dedupKey);
		this.alertRepository.save(created);
		log.info("Created alert {} (type={}, severity={}, house={}, dedup={})", created.getId(), created.getAlertType(),
				created.getSeverity(), created.getHouseId(), dedupKey);
		return AlertResponse.from(created);
	}

	@Transactional(readOnly = true)
	public PageResponse<AlertResponse> listAlerts(AlertStatus status, AlertSeverity severity, String houseId,
			Instant from, Instant to, Pageable pageable) {
		if (from != null && to != null && from.isAfter(to)) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "'from' timestamp must not be after 'to'");
		}
		final Set<String> scopedHouseIds;
		if (houseId != null && !houseId.isBlank()) {
			this.houseAccessService.requireHouseAccess(houseId.trim());
			scopedHouseIds = null;
		}
		else if (this.houseAccessService.isHouseScopedUser()) {
			scopedHouseIds = this.houseAccessService.getAssignedHouseIds();
			if (scopedHouseIds.isEmpty()) {
				return new PageResponse<>(List.of(), 0L, 0, pageable.getPageNumber(), pageable.getPageSize());
			}
		}
		else {
			scopedHouseIds = null;
		}
		Specification<AlertEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (scopedHouseIds != null) {
				predicates.add(root.get("houseId").in(scopedHouseIds));
			}
			if (status != null) {
				predicates.add(cb.equal(root.get("status"), status));
			}
			if (severity != null) {
				predicates.add(cb.equal(root.get("severity"), severity));
			}
			if (houseId != null && !houseId.isBlank()) {
				predicates.add(cb.equal(root.get("houseId"), houseId.trim()));
			}
			if (from != null) {
				predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
			}
			if (to != null) {
				predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};
		return PageResponse.from(this.alertRepository.findAll(spec, pageable).map(AlertResponse::from));
	}

	@Transactional(readOnly = true)
	public AlertResponse getAlert(String alertId) {
		AlertEntity entity = findAlertOrThrow(alertId);
		this.houseAccessService.requireHouseAccess(entity.getHouseId());
		return AlertResponse.from(entity);
	}

	@Transactional
	public AlertResponse acknowledgeAlert(String alertId, String actorId) {
		AlertEntity entity = findAlertOrThrow(alertId);
		this.houseAccessService.requireHouseAccess(entity.getHouseId());
		if (entity.getStatus().isTerminal()) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Cannot acknowledge a resolved or dismissed alert");
		}
		if (entity.getStatus() == AlertStatus.OPEN) {
			entity.acknowledge(actorId, Instant.now());
			this.alertRepository.save(entity);
			log.info("Acknowledged alert {} by {}", alertId, actorId);
		}
		return AlertResponse.from(entity);
	}

	@Transactional
	public AlertResponse updateAlertStatus(String alertId, AlertStatus targetStatus, String actorId) {
		if (targetStatus != AlertStatus.IN_PROGRESS && targetStatus != AlertStatus.RESOLVED
				&& targetStatus != AlertStatus.DISMISSED) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR,
					"Target status must be IN_PROGRESS, RESOLVED, or DISMISSED");
		}
		AlertEntity entity = findAlertOrThrow(alertId);
		this.houseAccessService.requireHouseAccess(entity.getHouseId());
		if (entity.getStatus().isTerminal() && entity.getStatus() != targetStatus) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Cannot transition alert from terminal state " + entity.getStatus());
		}
		entity.transitionTo(targetStatus, actorId, Instant.now());
		this.alertRepository.save(entity);
		log.info("Updated alert {} status to {} by {}", alertId, targetStatus, actorId);
		return AlertResponse.from(entity);
	}

	private AlertEntity findAlertOrThrow(String alertId) {
		return this.alertRepository.findById(alertId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Alert not found"));
	}

}
