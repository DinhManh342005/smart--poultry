package com.example.poultry.control.service;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import com.example.poultry.aiintegration.service.RecommendationRegistry;
import com.example.poultry.audit.domain.AuditActorType;
import com.example.poultry.audit.domain.AuditOutcome;
import com.example.poultry.audit.service.AuditPublisher;
import com.example.poultry.audit.service.AuditPublisher.AuditEventDraft;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.control.domain.ControlDecisionEntity;
import com.example.poultry.control.domain.ControlModeEntity;
import com.example.poultry.control.domain.ControlModeType;
import com.example.poultry.control.domain.ControlPolicyEntity;
import com.example.poultry.control.domain.ControlTriggerType;
import com.example.poultry.control.dto.request.AcceptRecommendationRequest;
import com.example.poultry.control.dto.request.RejectRecommendationRequest;
import com.example.poultry.control.dto.request.UpdateControlModeRequest;
import com.example.poultry.control.dto.request.UpsertControlPolicyRequest;
import com.example.poultry.control.dto.response.ControlDecisionResponse;
import com.example.poultry.control.dto.response.ControlModeResponse;
import com.example.poultry.control.dto.response.ControlPolicyResponse;
import com.example.poultry.control.dto.response.RecommendationDecisionResponse;
import com.example.poultry.control.repository.ControlDecisionRepository;
import com.example.poultry.control.repository.ControlModeRepository;
import com.example.poultry.control.repository.ControlPolicyRepository;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.iot.domain.CommandSourceMode;
import com.example.poultry.iot.domain.CommandType;
import com.example.poultry.iot.dto.request.CreateDeviceCommandRequest;
import com.example.poultry.iot.dto.response.CommandCreatedResponse;
import com.example.poultry.iot.dto.response.DeviceResponse;
import com.example.poultry.iot.service.DeviceCommandService;
import com.example.poultry.iot.service.DeviceService;
import com.example.poultry.iot.service.TelemetryQueryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ControlService implements RecommendationRegistry {

	private static final Logger log = LoggerFactory.getLogger(ControlService.class);

	private final ControlModeRepository modeRepository;

	private final ControlPolicyRepository policyRepository;

	private final ControlDecisionRepository decisionRepository;

	private final HouseCatalogService houseCatalogService;

	private final DeviceService deviceService;

	private final DeviceCommandService deviceCommandService;

	private final TelemetryQueryService telemetryQueryService;

	private final AuditPublisher auditPublisher;

	private final HouseAccessService houseAccessService;

	public ControlService(ControlModeRepository modeRepository, ControlPolicyRepository policyRepository,
			ControlDecisionRepository decisionRepository, HouseCatalogService houseCatalogService,
			DeviceService deviceService, DeviceCommandService deviceCommandService,
			TelemetryQueryService telemetryQueryService, AuditPublisher auditPublisher,
			HouseAccessService houseAccessService) {
		this.modeRepository = modeRepository;
		this.policyRepository = policyRepository;
		this.decisionRepository = decisionRepository;
		this.houseCatalogService = houseCatalogService;
		this.deviceService = deviceService;
		this.deviceCommandService = deviceCommandService;
		this.telemetryQueryService = telemetryQueryService;
		this.auditPublisher = auditPublisher;
		this.houseAccessService = houseAccessService;
	}

	@Transactional(readOnly = true)
	public ControlModeResponse getControlMode(String houseId) {
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);
		return this.modeRepository.findByHouseId(houseId)
			.map(ControlModeResponse::from)
			.orElseGet(() -> ControlModeResponse.defaultManual(houseId));
	}

	@Transactional
	public ControlModeResponse updateControlMode(String houseId, UpdateControlModeRequest request) {
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);
		String actorId = SecurityUtils.requireCurrentUser().userId();

		String resolvedPolicyId = null;
		Integer resolvedPolicyVersion = null;
		if (request.policyId() != null && !request.policyId().isBlank()) {
			ControlPolicyEntity policy = this.policyRepository.findById(request.policyId().trim())
				.filter(p -> p.getHouseId().equals(houseId))
				.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
						"Control policy not found for this house"));
			if (request.mode() == ControlModeType.AUTOMATIC && !policy.isActive()) {
				this.auditPublisher
					.recordAudit(new AuditEventDraft(actorId, AuditActorType.USER, "CONTROL_MODE_CHANGE_BLOCKED",
							"HOUSE", houseId, null, Map.of("requestedMode", "AUTOMATIC", "policyId", policy.getId()),
							AuditOutcome.FAILURE, "Cannot enable AUTOMATIC mode with an inactive control policy"));
				throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"Cannot enable AUTOMATIC mode with an inactive control policy");
			}
			if (request.mode() == ControlModeType.AUTOMATIC) {
				validateSafetyBounds(policy.getSafetyBounds());
			}
			resolvedPolicyId = policy.getId();
			resolvedPolicyVersion = policy.getVersion();
		}
		else if (request.mode() == ControlModeType.AUTOMATIC) {
			ControlPolicyEntity activePolicy = this.policyRepository
				.findFirstByHouseIdAndActiveTrueOrderByVersionDesc(houseId)
				.orElseThrow(() -> {
					this.auditPublisher
						.recordAudit(new AuditEventDraft(actorId, AuditActorType.USER, "CONTROL_MODE_CHANGE_BLOCKED",
								"HOUSE", houseId, null, Map.of("requestedMode", "AUTOMATIC"), AuditOutcome.FAILURE,
								"Cannot enable AUTOMATIC mode without an active control policy for this house"));
					return new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
							"Cannot enable AUTOMATIC mode without an active control policy for this house");
				});
			validateSafetyBounds(activePolicy.getSafetyBounds());
			resolvedPolicyId = activePolicy.getId();
			resolvedPolicyVersion = activePolicy.getVersion();
		}

		Optional<ControlModeEntity> existingOpt = this.modeRepository.findByHouseId(houseId);
		Map<String, Object> beforeState = existingOpt
			.<Map<String, Object>>map(e -> Map.of("mode", e.getMode().name(), "enabled", e.isEnabled()))
			.orElse(Map.of("mode", "MANUAL", "enabled", true));

		ControlModeEntity entity;
		if (existingOpt.isPresent()) {
			entity = existingOpt.get();
			entity.updateMode(request.mode(), resolvedPolicyId, request.enabled(), actorId);
		}
		else {
			boolean enabled = request.enabled() == null || request.enabled();
			entity = new ControlModeEntity(UuidV7Generator.generate(), houseId, request.mode(), resolvedPolicyId,
					enabled, actorId);
		}
		this.modeRepository.save(entity);

		Map<String, Object> afterState = new LinkedHashMap<>();
		afterState.put("mode", entity.getMode().name());
		afterState.put("enabled", entity.isEnabled());
		if (resolvedPolicyId != null) {
			afterState.put("policyId", resolvedPolicyId);
		}
		if (resolvedPolicyVersion != null) {
			afterState.put("policyVersion", resolvedPolicyVersion);
		}

		this.auditPublisher.recordAudit(new AuditEventDraft(actorId, AuditActorType.USER, "CONTROL_MODE_UPDATED",
				"HOUSE", houseId, beforeState, afterState, AuditOutcome.SUCCESS, null));
		log.info("Updated control mode for house {} to {} (policy={}) by {}", houseId, entity.getMode(),
				resolvedPolicyId, actorId);
		return ControlModeResponse.from(entity);
	}

	@Transactional(readOnly = true)
	public List<ControlPolicyResponse> listControlPolicies(String houseId) {
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);
		return this.policyRepository.findByHouseIdOrderByVersionDescCreatedAtDesc(houseId)
			.stream()
			.map(ControlPolicyResponse::from)
			.toList();
	}

	@Transactional
	public ControlPolicyResponse createControlPolicy(String houseId, UpsertControlPolicyRequest request) {
		return upsertControlPolicy(houseId, UuidV7Generator.generate(), request);
	}

	@Transactional
	public ControlPolicyResponse upsertControlPolicy(String houseId, String policyId,
			UpsertControlPolicyRequest request) {
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);
		validateSafetyBounds(request.safetyBounds());
		validatePolicyConfig(request.config());
		String actorId = SecurityUtils.requireCurrentUser().userId();

		boolean makeActive = Boolean.TRUE.equals(request.active());
		if (Boolean.FALSE.equals(request.active())) {
			Optional<ControlModeEntity> currentMode = this.modeRepository.findByHouseId(houseId);
			if (currentMode.isPresent() && currentMode.get().getMode() == ControlModeType.AUTOMATIC
					&& currentMode.get().isEnabled()) {
				boolean anotherActiveExists = this.policyRepository.findByHouseIdAndActiveTrue(houseId)
					.stream()
					.anyMatch(p -> !p.getId().equals(policyId));
				if (!anotherActiveExists) {
					throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
							"Switch house out of AUTOMATIC mode before deactivating its active control policy");
				}
			}
		}
		if (makeActive) {
			for (ControlPolicyEntity activePolicy : this.policyRepository.findByHouseIdAndActiveTrue(houseId)) {
				if (!activePolicy.getId().equals(policyId)) {
					activePolicy.deactivate();
					this.policyRepository.save(activePolicy);
				}
			}
		}

		Optional<ControlPolicyEntity> existingOpt = this.policyRepository.findById(policyId);
		ControlPolicyEntity entity;
		if (existingOpt.isPresent()) {
			entity = existingOpt.get();
			if (!entity.getHouseId().equals(houseId)) {
				throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "Policy belongs to a different house");
			}
			entity.updatePolicy(request.name(), request.config(), request.active(), request.safetyBounds());
		}
		else {
			String effectiveId = (policyId != null && policyId.length() <= 36) ? policyId : UuidV7Generator.generate();
			int nextVersion = this.policyRepository.findByHouseIdOrderByVersionDescCreatedAtDesc(houseId)
				.stream()
				.mapToInt(ControlPolicyEntity::getVersion)
				.max()
				.orElse(0) + 1;
			entity = new ControlPolicyEntity(effectiveId, houseId, request.name().trim(), nextVersion, request.config(),
					makeActive, request.safetyBounds(), actorId);
		}
		this.policyRepository.save(entity);

		this.auditPublisher.recordAudit(new AuditEventDraft(actorId, AuditActorType.USER, "CONTROL_POLICY_UPSERTED",
				"CONTROL_POLICY", entity.getId(), null, Map.of("houseId", houseId, "name", entity.getName(), "version",
						entity.getVersion(), "active", entity.isActive()),
				AuditOutcome.SUCCESS, null));
		log.info("Upserted control policy {} (v{}) for house {}", entity.getId(), entity.getVersion(), houseId);
		return ControlPolicyResponse.from(entity);
	}

	@Override
	@Transactional
	public List<Map<String, Object>> registerAdvisoryRecommendations(String houseId, Map<String, Object> inputContext,
			List<Map<String, Object>> recommendations) {
		if (recommendations == null || recommendations.isEmpty()) {
			return List.of();
		}
		String activePolicyId = this.policyRepository.findFirstByHouseIdAndActiveTrueOrderByVersionDesc(houseId)
			.map(ControlPolicyEntity::getId)
			.orElse(null);

		List<Map<String, Object>> enriched = new ArrayList<>(recommendations.size());
		for (Map<String, Object> rec : recommendations) {
			String decisionId = UuidV7Generator.generate();
			Map<String, Object> decisionPayload = new LinkedHashMap<>(rec);
			decisionPayload.put("recommendationId", decisionId);
			decisionPayload.put("status", "PENDING_APPROVAL");

			ControlDecisionEntity entity = new ControlDecisionEntity(decisionId, houseId, activePolicyId,
					ControlModeType.AI_ASSISTED, ControlTriggerType.RISK_EVALUATION,
					inputContext == null ? Map.of() : inputContext, decisionPayload);
			this.decisionRepository.save(entity);
			enriched.add(decisionPayload);
		}
		return enriched;
	}

	@Transactional
	public RecommendationDecisionResponse acceptRecommendation(String recommendationId,
			AcceptRecommendationRequest request) {
		ControlDecisionEntity entity = findDecisionOrThrow(recommendationId);
		this.houseAccessService.requireHouseAccess(entity.getHouseId());
		String actorId = SecurityUtils.requireCurrentUser().userId();
		Instant now = Instant.now();

		ensurePendingAndNotExpired(entity, now);

		this.modeRepository.findByHouseId(entity.getHouseId()).ifPresent(mode -> {
			if (!mode.isEnabled()) {
				throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"Control execution is currently disabled for this house");
			}
		});

		String actionCode = String.valueOf(entity.getDecision().getOrDefault("actionCode", ""))
			.toUpperCase(Locale.ROOT);
		String targetType = String.valueOf(entity.getDecision().getOrDefault("targetType", "DEVICE"))
			.toUpperCase(Locale.ROOT);
		boolean hasExplicitDeviceOverride = request != null && request.deviceId() != null
				&& !request.deviceId().isBlank();

		if ("STAFF".equals(targetType) && !hasExplicitDeviceOverride
				&& (request == null || request.commandType() == null)) {
			// Non-actuator operational guidance (e.g. CHECK_WATER_SYSTEM,
			// ALERT_VETERINARIAN)
			entity.markAccepted(actorId, now, null, false,
					request == null ? "Operational staff action accepted" : request.note());
			this.decisionRepository.save(entity);

			this.auditPublisher.recordAudit(new AuditEventDraft(actorId, AuditActorType.USER, "RECOMMENDATION_ACCEPTED",
					"CONTROL_DECISION", entity.getId(), Map.of("status", "PENDING_APPROVAL"),
					Map.of("status", "ACCEPTED", "executed", false, "actionCode", actionCode), AuditOutcome.SUCCESS,
					null));

			return new RecommendationDecisionResponse(entity.getId(), entity.getHouseId(), "ACCEPTED", false, null,
					null, null, null, null, now);
		}

		// Actuator execution path: require fresh sensor telemetry (COMMAND_CONTRACT.md
		// §6)
		if (this.telemetryQueryService.listLatestNonStaleSensors(entity.getHouseId()).isEmpty()) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Cannot execute AI-assisted device command without fresh non-stale sensor data");
		}

		ResolvedCommandPlan plan = resolveCommandPlan(entity, request);
		String preferredDevice = (request != null && request.deviceId() != null && !request.deviceId().isBlank())
				? request.deviceId().trim() : String.valueOf(entity.getDecision().getOrDefault("targetId", ""));
		DeviceResponse targetDevice = this.deviceService
			.findControllableDeviceForHouse(entity.getHouseId(), preferredDevice)
			.orElseThrow(() -> new BusinessException(ErrorCode.DEVICE_UNAVAILABLE,
					"No controllable actuator or gateway device is registered for house " + entity.getHouseId()));

		String idempotencyKey = "rec-accept-" + entity.getId();
		CommandCreatedResponse createdCmd = this.deviceCommandService.createCommand(targetDevice.id(),
				new CreateDeviceCommandRequest(plan.commandType(), plan.desiredState(), CommandSourceMode.AI_ASSISTED,
						idempotencyKey),
				idempotencyKey, actorId);

		entity.markAccepted(actorId, now, createdCmd.commandId(), true, request == null ? null : request.note());
		this.decisionRepository.save(entity);

		this.auditPublisher.recordAudit(new AuditEventDraft(actorId, AuditActorType.USER, "RECOMMENDATION_ACCEPTED",
				"CONTROL_DECISION", entity.getId(), Map.of("status", "PENDING_APPROVAL"), Map.of("status", "ACCEPTED",
						"executed", true, "commandId", createdCmd.commandId(), "deviceId", targetDevice.id()),
				AuditOutcome.SUCCESS, null));

		log.info("Accepted recommendation {} -> dispatched AI_ASSISTED command {} on device {}", entity.getId(),
				createdCmd.commandId(), targetDevice.id());
		return new RecommendationDecisionResponse(entity.getId(), entity.getHouseId(), "ACCEPTED", true,
				createdCmd.commandId(), createdCmd.status(), targetDevice.id(), plan.commandType(), plan.desiredState(),
				now);
	}

	@Transactional
	public RecommendationDecisionResponse rejectRecommendation(String recommendationId,
			RejectRecommendationRequest request) {
		ControlDecisionEntity entity = findDecisionOrThrow(recommendationId);
		this.houseAccessService.requireHouseAccess(entity.getHouseId());
		String actorId = SecurityUtils.requireCurrentUser().userId();
		Instant now = Instant.now();

		ensurePendingAndNotExpired(entity, now);

		String reason = request == null ? null : request.reason();
		entity.markRejected(actorId, now, reason);
		this.decisionRepository.save(entity);

		this.auditPublisher.recordAudit(new AuditEventDraft(actorId, AuditActorType.USER, "RECOMMENDATION_REJECTED",
				"CONTROL_DECISION", entity.getId(), Map.of("status", "PENDING_APPROVAL"),
				Map.of("status", "REJECTED", "executed", false), AuditOutcome.SUCCESS, null));

		log.info("Rejected recommendation {} by {}", entity.getId(), actorId);
		return new RecommendationDecisionResponse(entity.getId(), entity.getHouseId(), "REJECTED", false, null, null,
				null, null, null, now);
	}

	@Transactional(readOnly = true)
	public List<ControlDecisionResponse> listHouseDecisions(String houseId, int limit) {
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);
		return this.decisionRepository
			.findByHouseIdOrderByCreatedAtDesc(houseId, PageRequest.of(0, Math.max(1, Math.min(limit, 100))))
			.stream()
			.map(ControlDecisionResponse::from)
			.toList();
	}

	@Transactional(readOnly = true)
	public List<ControlDecisionResponse> listRecentDecisions(String houseId, Pageable pageable) {
		if (houseId != null && !houseId.isBlank()) {
			String normalizedHouseId = houseId.trim();
			this.houseAccessService.requireHouseAccess(normalizedHouseId);
			this.houseCatalogService.requireHouseExists(normalizedHouseId);
			return this.decisionRepository.findByHouseIdOrderByCreatedAtDesc(normalizedHouseId, pageable)
				.stream()
				.map(ControlDecisionResponse::from)
				.toList();
		}
		if (this.houseAccessService.isHouseScopedUser()) {
			Set<String> assignedHouseIds = this.houseAccessService.getAssignedHouseIds();
			if (assignedHouseIds.isEmpty()) {
				return List.of();
			}
			return this.decisionRepository.findByHouseIdInOrderByCreatedAtDesc(assignedHouseIds, pageable)
				.stream()
				.map(ControlDecisionResponse::from)
				.toList();
		}
		return this.decisionRepository.findAllByOrderByCreatedAtDesc(pageable)
			.getContent()
			.stream()
			.map(ControlDecisionResponse::from)
			.toList();
	}

	private ControlDecisionEntity findDecisionOrThrow(String recommendationId) {
		return this.decisionRepository.findById(recommendationId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
					"Recommendation not found: " + recommendationId));
	}

	private void ensurePendingAndNotExpired(ControlDecisionEntity entity, Instant now) {
		String currentStatus = String.valueOf(entity.getDecision().getOrDefault("status", "PENDING_APPROVAL"));
		if (!"PENDING_APPROVAL".equalsIgnoreCase(currentStatus)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
					"Recommendation has already been processed (" + currentStatus + ")");
		}
		Object validUntilObj = entity.getDecision().get("validUntil");
		if (validUntilObj != null) {
			try {
				Instant validUntil = OffsetDateTime.parse(String.valueOf(validUntilObj)).toInstant();
				if (now.isAfter(validUntil)) {
					entity.markExpired(now);
					this.decisionRepository.save(entity);
					throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
							"Recommendation expired at " + validUntil);
				}
			}
			catch (BusinessException ex) {
				throw ex;
			}
			catch (Exception ignored) {
				// Non-ISO validUntil timestamp; continue
			}
		}
	}

	private ResolvedCommandPlan resolveCommandPlan(ControlDecisionEntity entity, AcceptRecommendationRequest request) {
		CommandType cmdType;
		Map<String, Object> desiredState = new LinkedHashMap<>();

		if (request != null && request.commandType() != null) {
			cmdType = request.commandType();
			if (request.desiredState() != null) {
				desiredState.putAll(request.desiredState());
			}
		}
		else {
			String actionCode = String.valueOf(entity.getDecision().getOrDefault("actionCode", ""))
				.toUpperCase(Locale.ROOT);
			switch (actionCode) {
				case "INCREASE_VENTILATION" -> {
					cmdType = CommandType.SET_SPEED;
					desiredState.put("speed", 100);
				}
				case "ADJUST_VENTILATION" -> {
					cmdType = CommandType.SET_SPEED;
					desiredState.put("speed", 80);
				}
				case "DECREASE_VENTILATION" -> {
					cmdType = CommandType.SET_SPEED;
					desiredState.put("speed", 30);
				}
				case "ADJUST_HEATING" -> cmdType = CommandType.TURN_ON;
				default -> throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"Action '" + actionCode + "' requires explicit commandType or cannot drive an actuator");
			}
		}

		// Enforce active control policy safety_bounds on fan speed if configured
		if (cmdType == CommandType.SET_SPEED && desiredState.get("speed") instanceof Number speedNum) {
			int requestedSpeed = speedNum.intValue();
			Optional<ControlPolicyEntity> activePolicy = this.policyRepository
				.findFirstByHouseIdAndActiveTrueOrderByVersionDesc(entity.getHouseId());
			if (activePolicy.isPresent()) {
				Map<String, Object> bounds = activePolicy.get().getSafetyBounds();
				Integer minSpeed = extractIntBound(bounds, "minFanSpeed", "minSpeed");
				Integer maxSpeed = extractIntBound(bounds, "maxFanSpeed", "maxSpeed");
				if (minSpeed != null && requestedSpeed < minSpeed) {
					throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
							"Requested speed " + requestedSpeed + "% violates policy minimum (" + minSpeed + "%)");
				}
				if (maxSpeed != null && requestedSpeed > maxSpeed) {
					if (request != null && request.commandType() != null) {
						throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
								"Requested speed " + requestedSpeed + "% violates policy maximum (" + maxSpeed + "%)");
					}
					// Clamp default AI action speed to house policy maximum
					desiredState.put("speed", maxSpeed);
				}
			}
		}

		return new ResolvedCommandPlan(cmdType, desiredState);
	}

	private void validateSafetyBounds(Map<String, Object> bounds) {
		if (bounds == null) {
			return;
		}
		Integer minSpeed = extractIntBound(bounds, "minFanSpeed", "minSpeed");
		Integer maxSpeed = extractIntBound(bounds, "maxFanSpeed", "maxSpeed");
		if (minSpeed != null && (minSpeed < 0 || minSpeed > 100)) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "minFanSpeed must be between 0 and 100");
		}
		if (maxSpeed != null && (maxSpeed < 0 || maxSpeed > 100)) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "maxFanSpeed must be between 0 and 100");
		}
		if (minSpeed != null && maxSpeed != null && minSpeed > maxSpeed) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"minFanSpeed must be less than or equal to maxFanSpeed");
		}
	}

	private void validatePolicyConfig(Map<String, Object> config) {
		if (config == null) {
			return;
		}
		Double hysteresis = extractDoubleBound(config, "hysteresisC", "hysteresis");
		if (hysteresis != null && hysteresis < 0.0) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "hysteresisC must be >= 0");
		}
		Integer cooldown = extractIntBound(config, "cooldownSeconds", "minSwitchIntervalSeconds");
		if (cooldown != null && cooldown < 0) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "cooldownSeconds must be >= 0");
		}
		Integer manualCooldown = extractIntBound(config, "manualOverrideCooldownSeconds", "manualCooldownSeconds");
		if (manualCooldown != null && manualCooldown < 0) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "manualOverrideCooldownSeconds must be >= 0");
		}
		validateOptionalPercent(config, "attentionFanSpeed");
		validateOptionalPercent(config, "criticalFanSpeed");
		validateOptionalPercent(config, "normalFanSpeed");
	}

	private void validateOptionalPercent(Map<String, Object> config, String key) {
		Object val = config.get(key);
		if (val instanceof Number n) {
			int speed = n.intValue();
			if (speed < 0 || speed > 100) {
				throw new BusinessException(ErrorCode.VALIDATION_ERROR, key + " must be between 0 and 100");
			}
		}
	}

	private Double extractDoubleBound(Map<String, Object> map, String primaryKey, String secondaryKey) {
		Object val = map.containsKey(primaryKey) ? map.get(primaryKey) : map.get(secondaryKey);
		return (val instanceof Number n) ? n.doubleValue() : null;
	}

	private Integer extractIntBound(Map<String, Object> bounds, String primaryKey, String secondaryKey) {
		Object val = bounds.containsKey(primaryKey) ? bounds.get(primaryKey) : bounds.get(secondaryKey);
		return (val instanceof Number n) ? n.intValue() : null;
	}

	private record ResolvedCommandPlan(CommandType commandType, Map<String, Object> desiredState) {
	}

}
