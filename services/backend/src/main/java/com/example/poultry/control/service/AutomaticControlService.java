package com.example.poultry.control.service;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.example.poultry.alert.domain.AlertSeverity;
import com.example.poultry.alert.domain.AlertType;
import com.example.poultry.alert.service.AlertPublisher;
import com.example.poultry.alert.service.AlertPublisher.AlertDraft;
import com.example.poultry.audit.domain.AuditActorType;
import com.example.poultry.audit.domain.AuditOutcome;
import com.example.poultry.audit.service.AuditPublisher;
import com.example.poultry.audit.service.AuditPublisher.AuditEventDraft;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.control.domain.ControlDecisionEntity;
import com.example.poultry.control.domain.ControlModeEntity;
import com.example.poultry.control.domain.ControlModeType;
import com.example.poultry.control.domain.ControlPolicyEntity;
import com.example.poultry.control.domain.ControlTriggerType;
import com.example.poultry.control.repository.ControlDecisionRepository;
import com.example.poultry.control.repository.ControlModeRepository;
import com.example.poultry.control.repository.ControlPolicyRepository;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.farm.service.HouseCatalogService.HouseThresholdSnapshot;
import com.example.poultry.iot.config.IotProperties;
import com.example.poultry.iot.domain.CommandStatus;
import com.example.poultry.iot.domain.CommandType;
import com.example.poultry.iot.domain.DeviceStatus;
import com.example.poultry.iot.domain.ReadingQuality;
import com.example.poultry.iot.domain.SensorMetric;
import com.example.poultry.iot.domain.SensorReadingEntity;
import com.example.poultry.iot.dto.response.CommandCreatedResponse;
import com.example.poultry.iot.dto.response.DeviceCommandDetailResponse;
import com.example.poultry.iot.dto.response.DeviceResponse;
import com.example.poultry.iot.repository.SensorReadingRepository;
import com.example.poultry.iot.service.AutomaticTelemetryEvaluator;
import com.example.poultry.iot.service.DeviceCommandService;
import com.example.poultry.iot.service.DeviceService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Safety-first AUTOMATIC control rule engine (DEC-015). Evaluates fresh GOOD telemetry
 * against house-configured thresholds and active ControlPolicy safety bounds, enforcing
 * hysteresis, cooldown, manual-override protection, device liveness, and full audit
 * logging without hardcoding universal poultry thresholds.
 */
@Service
public class AutomaticControlService implements AutomaticTelemetryEvaluator {

	private static final Logger log = LoggerFactory.getLogger(AutomaticControlService.class);

	private static final String SAFE_STATE_REFERENCE = "iot/README.md (DEC-015 Safe-State Matrix)";

	private static final double DEFAULT_HYSTERESIS = 1.0;

	private static final int DEFAULT_COOLDOWN_SECONDS = 60;

	private static final int DEFAULT_MANUAL_OVERRIDE_COOLDOWN_SECONDS = 180;

	private static final int DEFAULT_ATTENTION_FAN_SPEED = 75;

	private static final int DEFAULT_CRITICAL_FAN_SPEED = 100;

	private static final int DEFAULT_NORMAL_FAN_SPEED = 0;

	private final ControlModeRepository modeRepository;

	private final ControlPolicyRepository policyRepository;

	private final ControlDecisionRepository decisionRepository;

	private final HouseCatalogService houseCatalogService;

	private final DeviceService deviceService;

	private final DeviceCommandService deviceCommandService;

	private final AlertPublisher alertPublisher;

	private final AuditPublisher auditPublisher;

	private final IotProperties iotProperties;

	private final SensorReadingRepository sensorReadingRepository;

	public AutomaticControlService(ControlModeRepository modeRepository, ControlPolicyRepository policyRepository,
			ControlDecisionRepository decisionRepository, HouseCatalogService houseCatalogService,
			DeviceService deviceService, DeviceCommandService deviceCommandService, AlertPublisher alertPublisher,
			AuditPublisher auditPublisher, IotProperties iotProperties,
			SensorReadingRepository sensorReadingRepository) {
		this.modeRepository = modeRepository;
		this.policyRepository = policyRepository;
		this.decisionRepository = decisionRepository;
		this.houseCatalogService = houseCatalogService;
		this.deviceService = deviceService;
		this.deviceCommandService = deviceCommandService;
		this.alertPublisher = alertPublisher;
		this.auditPublisher = auditPublisher;
		this.iotProperties = iotProperties;
		this.sensorReadingRepository = sensorReadingRepository;
	}

	@Override
	@Transactional
	public void evaluateOnTelemetry(String houseId, String reportingDeviceId, List<IngestedReading> readings,
			Instant evaluatedAt) {
		Optional<ControlModeEntity> modeOpt = this.modeRepository.findByHouseId(houseId);
		if (modeOpt.isEmpty()) {
			return;
		}
		ControlModeEntity mode = modeOpt.get();
		if (mode.getMode() != ControlModeType.AUTOMATIC || !mode.isEnabled()) {
			return;
		}

		Instant wallNow = Instant.now();
		Instant effectiveEvalTime = evaluatedAt == null ? wallNow : evaluatedAt;

		Optional<ControlPolicyEntity> policyOpt = resolveActivePolicy(houseId, mode.getPolicyId());
		if (policyOpt.isEmpty()) {
			recordBlockedDecision(houseId, null, null, "NO_ACTIVE_POLICY",
					"AUTOMATIC control blocked because no active control policy is configured for this house",
					buildReadingsInput(reportingDeviceId, readings, null), true);
			return;
		}
		ControlPolicyEntity policy = policyOpt.get();

		// 1. Strict sensor quality & freshness gate (01_DOMAIN_SAFETY_RULES §3)
		List<IngestedReading> unsafeReadings = readings == null ? List.of()
				: readings.stream()
					.filter(r -> r.quality() == ReadingQuality.BAD || r.quality() == ReadingQuality.STALE)
					.toList();
		List<IngestedReading> goodReadings = readings == null ? List.of()
				: readings.stream().filter(r -> r.quality() == ReadingQuality.GOOD).toList();

		if (!unsafeReadings.isEmpty() || goodReadings.isEmpty()) {
			String reason = !unsafeReadings.isEmpty()
					? "AUTOMATIC control blocked due to unsafe sensor reading(s): " + summarizeReadings(unsafeReadings)
					: "AUTOMATIC control blocked because no fresh GOOD sensor readings were present";
			recordBlockedDecision(houseId, policy.getId(), policy.getVersion(), "UNSAFE_SENSOR_QUALITY", reason,
					buildReadingsInput(reportingDeviceId, readings, policy.getVersion()), true);
			return;
		}

		// 2. House-configured thresholds only (DEC-016: never hardcode universal poultry
		// thresholds)
		Map<String, HouseThresholdSnapshot> thresholdsByMetric = this.houseCatalogService.getHouseThresholds(houseId)
			.stream()
			.collect(Collectors.toMap(HouseThresholdSnapshot::metric, Function.identity(), (a, b) -> a));
		if (thresholdsByMetric.isEmpty()) {
			log.debug("Skipping AUTOMATIC evaluation for house {}: no house_thresholds configured", houseId);
			return;
		}

		PolicySettings settings = parsePolicySettings(policy);
		Optional<ControlDecisionEntity> lastAutoDecision = this.decisionRepository
			.findFirstByHouseIdAndModeAndExecutedTrueOrderByCreatedAtDesc(houseId, ControlModeType.AUTOMATIC);

		// 3. Aggregate fresh GOOD readings across all zones in the house (prevents
		// multi-zone tug-of-war between ZONE_A and ZONE_B)
		List<IngestedReading> houseWideGoodReadings = mergeHouseWideFreshGoodReadings(houseId, goodReadings, wallNow);

		RuleEvaluationPlan plan = evaluateRules(houseWideGoodReadings, thresholdsByMetric, settings, lastAutoDecision);
		if (plan != null) {
			dispatchVentilationPlan(houseId, reportingDeviceId, houseWideGoodReadings, policy, settings,
					lastAutoDecision, plan, wallNow, effectiveEvalTime);
		}

		evaluateAndDispatchHeaterControl(houseId, reportingDeviceId, houseWideGoodReadings, thresholdsByMetric, policy,
				settings, wallNow, effectiveEvalTime);
	}

	private List<IngestedReading> mergeHouseWideFreshGoodReadings(String houseId, List<IngestedReading> incomingGood,
			Instant wallNow) {
		Map<String, IngestedReading> merged = new LinkedHashMap<>();
		for (IngestedReading r : incomingGood) {
			String key = normalizeZoneKey(r.zoneId()) + ":" + r.metric().name();
			merged.put(key, r);
		}
		long staleThresholdSec = this.iotProperties.staleThresholdSeconds();
		List<SensorReadingEntity> recent = this.sensorReadingRepository.findRecentByHouseId(houseId,
				PageRequest.of(0, 50));
		for (SensorReadingEntity entity : recent) {
			if (entity.getQualityStatus() != ReadingQuality.GOOD || entity.getMeasuredAt() == null) {
				continue;
			}
			long ageSec = Duration.between(entity.getMeasuredAt(), wallNow).getSeconds();
			if (ageSec > staleThresholdSec) {
				continue;
			}
			String key = normalizeZoneKey(entity.getZoneId()) + ":" + entity.getMetric().name();
			merged.putIfAbsent(key, new IngestedReading(entity.getMetric(), entity.getValue(), entity.getUnit(),
					entity.getQualityStatus(), entity.getZoneId(), entity.getMeasuredAt()));
		}
		return new ArrayList<>(merged.values());
	}

	private String normalizeZoneKey(String zoneId) {
		return (zoneId == null || zoneId.isBlank()) ? "HOUSE" : zoneId.trim().toUpperCase();
	}

	private void dispatchVentilationPlan(String houseId, String reportingDeviceId, List<IngestedReading> goodReadings,
			ControlPolicyEntity policy, PolicySettings settings, Optional<ControlDecisionEntity> lastAutoDecision,
			RuleEvaluationPlan plan, Instant wallNow, Instant effectiveEvalTime) {
		// 4. Target controllable ventilation device connectivity & liveness check
		Optional<DeviceResponse> targetDeviceOpt = this.deviceService.findControllableDeviceForHouse(houseId,
				settings.preferredDeviceId());
		if (targetDeviceOpt.isEmpty()) {
			recordBlockedDecision(houseId, policy.getId(), policy.getVersion(), "DEVICE_UNAVAILABLE",
					"AUTOMATIC control blocked: no controllable actuator/gateway registered for house " + houseId,
					buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), plan), true);
			return;
		}
		DeviceResponse targetDevice = targetDeviceOpt.get();
		boolean deviceFresh = targetDevice.lastSeenAt() != null && Duration.between(targetDevice.lastSeenAt(), wallNow)
			.getSeconds() <= this.iotProperties.staleThresholdSeconds();
		if (targetDevice.status() != DeviceStatus.ONLINE || !deviceFresh) {
			recordBlockedDecision(houseId, policy.getId(), policy.getVersion(), "DEVICE_OFFLINE",
					"AUTOMATIC control blocked: controllable device " + targetDevice.deviceCode() + " is not ONLINE"
							+ " (status=" + targetDevice.status() + "); hardware safe-state applies",
					buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), plan), true);
			return;
		}

		// 5. Manual override protection (respect recent operator command)
		if (settings.manualOverrideCooldownSeconds() > 0) {
			Optional<DeviceCommandDetailResponse> latestManual = this.deviceCommandService
				.findLatestManualCommand(targetDevice.id());
			if (latestManual.isPresent()) {
				long secondsSinceManual = Duration.between(latestManual.get().issuedAt(), wallNow).getSeconds();
				if (secondsSinceManual >= 0 && secondsSinceManual < settings.manualOverrideCooldownSeconds()) {
					recordSkippedDecision(houseId, policy, "MANUAL_OVERRIDE_ACTIVE",
							"AUTOMATIC control deferred due to recent MANUAL command " + latestManual.get().commandId(),
							buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), plan));
					return;
				}
			}
		}

		// 6. Anti-oscillation cooldown (allow immediate escalation to CRITICAL)
		if (settings.cooldownSeconds() > 0 && lastAutoDecision.isPresent()) {
			ControlDecisionEntity prev = lastAutoDecision.get();
			boolean prevWasSameDevice = targetDevice.id().equals(String.valueOf(prev.getDecision().get("deviceId")));
			if (prevWasSameDevice) {
				long secondsSinceLast = Duration.between(prev.getCreatedAt(), wallNow).getSeconds();
				String prevSeverity = String.valueOf(prev.getDecision().getOrDefault("severity", "NORMAL"));
				boolean escalatingToCritical = "CRITICAL".equals(plan.severity()) && !"CRITICAL".equals(prevSeverity);
				if (!escalatingToCritical && secondsSinceLast >= 0 && secondsSinceLast < settings.cooldownSeconds()) {
					recordSkippedDecision(houseId, policy, "COOLDOWN_ACTIVE",
							"AUTOMATIC control deferred by cooldown (" + secondsSinceLast + "s / "
									+ settings.cooldownSeconds() + "s)",
							buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), plan));
					return;
				}
			}
		}

		// 7. Conflicting in-flight command check & redundant-state avoidance
		if (this.deviceCommandService.hasActiveInFlightCommand(targetDevice.id(), wallNow)) {
			recordBlockedDecision(houseId, policy.getId(), policy.getVersion(), "CONFLICTING_IN_FLIGHT_COMMAND",
					"AUTOMATIC control deferred because device " + targetDevice.deviceCode()
							+ " already has an active in-flight command",
					buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), plan), false);
			return;
		}

		Optional<DeviceCommandDetailResponse> latestCmd = this.deviceCommandService
			.findLatestCommand(targetDevice.id());
		if (latestCmd.isPresent() && isRedundantAchievedState(latestCmd.get(), plan)) {
			log.debug("Skipping redundant AUTOMATIC command on device {}: state already matches {}",
					targetDevice.deviceCode(), plan.ruleId());
			return;
		}

		// 8. Execute validated AUTOMATIC command & persist decision + audit log
		executeAutomaticCommand(houseId, reportingDeviceId, goodReadings, policy, targetDevice, plan, wallNow,
				effectiveEvalTime);
	}

	private void evaluateAndDispatchHeaterControl(String houseId, String reportingDeviceId,
			List<IngestedReading> goodReadings, Map<String, HouseThresholdSnapshot> thresholdsByMetric,
			ControlPolicyEntity policy, PolicySettings settings, Instant wallNow, Instant effectiveEvalTime) {
		Optional<DeviceResponse> heaterOpt = this.deviceService.findHeaterDeviceForHouse(houseId,
				settings.preferredHeaterDeviceId());
		if (heaterOpt.isEmpty()) {
			return;
		}
		DeviceResponse heater = heaterOpt.get();
		Optional<DeviceCommandDetailResponse> latestHeaterCmd = this.deviceCommandService
			.findLatestCommand(heater.id());
		boolean heaterCurrentlyOn = isHeaterActive(latestHeaterCmd);

		RuleEvaluationPlan heaterPlan = evaluateHeaterRules(goodReadings, thresholdsByMetric, settings,
				heaterCurrentlyOn);
		if (heaterPlan == null) {
			return;
		}

		boolean heaterFresh = heater.lastSeenAt() != null && Duration.between(heater.lastSeenAt(), wallNow)
			.getSeconds() <= this.iotProperties.staleThresholdSeconds();
		if (heater.status() != DeviceStatus.ONLINE || !heaterFresh) {
			recordBlockedDecision(houseId, policy.getId(), policy.getVersion(), "DEVICE_OFFLINE",
					"AUTOMATIC heater control blocked: heater " + heater.deviceCode() + " is not ONLINE (status="
							+ heater.status() + "); hardware safe-state forces HEATER=OFF",
					buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), heaterPlan), true);
			return;
		}

		// Manual override protection (still allow immediate overheat safety interlock
		// OFF)
		boolean isOverheatInterlock = "auto-heater-overheat-interlock".equals(heaterPlan.ruleId());
		if (!isOverheatInterlock && settings.manualOverrideCooldownSeconds() > 0) {
			Optional<DeviceCommandDetailResponse> latestManual = this.deviceCommandService
				.findLatestManualCommand(heater.id());
			if (latestManual.isPresent()) {
				long secondsSinceManual = Duration.between(latestManual.get().issuedAt(), wallNow).getSeconds();
				if (secondsSinceManual >= 0 && secondsSinceManual < settings.manualOverrideCooldownSeconds()) {
					recordSkippedDecision(houseId, policy, "MANUAL_OVERRIDE_ACTIVE",
							"AUTOMATIC heater control deferred due to recent MANUAL command "
									+ latestManual.get().commandId(),
							buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), heaterPlan));
					return;
				}
			}
		}

		// Anti-oscillation cooldown scoped to the heater device (bypass on CRITICAL or
		// overheat interlock)
		if (!isOverheatInterlock && !"CRITICAL".equals(heaterPlan.severity()) && settings.cooldownSeconds() > 0
				&& latestHeaterCmd.isPresent() && latestHeaterCmd.get().issuedAt() != null) {
			long secondsSinceLast = Duration.between(latestHeaterCmd.get().issuedAt(), wallNow).getSeconds();
			if (secondsSinceLast >= 0 && secondsSinceLast < settings.cooldownSeconds()) {
				recordSkippedDecision(houseId, policy, "COOLDOWN_ACTIVE",
						"AUTOMATIC heater control deferred by cooldown (" + secondsSinceLast + "s / "
								+ settings.cooldownSeconds() + "s)",
						buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), heaterPlan));
				return;
			}
		}

		if (this.deviceCommandService.hasActiveInFlightCommand(heater.id(), wallNow)) {
			recordBlockedDecision(houseId, policy.getId(), policy.getVersion(), "CONFLICTING_IN_FLIGHT_COMMAND",
					"AUTOMATIC heater control deferred because device " + heater.deviceCode()
							+ " already has an active in-flight command",
					buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), heaterPlan), false);
			return;
		}

		if (latestHeaterCmd.isPresent() && isRedundantAchievedState(latestHeaterCmd.get(), heaterPlan)) {
			log.debug("Skipping redundant AUTOMATIC heater command on device {}: state already matches {}",
					heater.deviceCode(), heaterPlan.ruleId());
			return;
		}

		executeAutomaticCommand(houseId, reportingDeviceId, goodReadings, policy, heater, heaterPlan, wallNow,
				effectiveEvalTime);
	}

	private void executeAutomaticCommand(String houseId, String reportingDeviceId, List<IngestedReading> goodReadings,
			ControlPolicyEntity policy, DeviceResponse targetDevice, RuleEvaluationPlan plan, Instant wallNow,
			Instant effectiveEvalTime) {
		String decisionId = UuidV7Generator.generate();
		String idempotencyKey = "auto-" + decisionId;
		try {
			CommandCreatedResponse created = this.deviceCommandService.createAutomaticCommand(targetDevice.id(),
					plan.commandType(), plan.desiredState(), idempotencyKey, wallNow);

			Map<String, Object> decisionPayload = new LinkedHashMap<>();
			decisionPayload.put("status", "EXECUTED");
			decisionPayload.put("ruleId", plan.ruleId());
			decisionPayload.put("severity", plan.severity());
			decisionPayload.put("reason", plan.reason());
			decisionPayload.put("policyVersion", policy.getVersion());
			decisionPayload.put("deviceId", targetDevice.id());
			decisionPayload.put("deviceCode", targetDevice.deviceCode());
			decisionPayload.put("deviceType", targetDevice.deviceType().name());
			decisionPayload.put("commandType", plan.commandType().name());
			decisionPayload.put("desiredState", plan.desiredState());
			decisionPayload.put("safeStateReference", SAFE_STATE_REFERENCE);

			ControlDecisionEntity decisionEntity = new ControlDecisionEntity(decisionId, houseId, policy.getId(),
					ControlModeType.AUTOMATIC, ControlTriggerType.THRESHOLD,
					buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), plan), decisionPayload);
			decisionEntity.markAutomaticExecuted(created.commandId(), effectiveEvalTime);
			this.decisionRepository.save(decisionEntity);

			Map<String, Object> auditAfter = new LinkedHashMap<>();
			auditAfter.put("houseId", houseId);
			auditAfter.put("policyId", policy.getId());
			auditAfter.put("policyVersion", policy.getVersion());
			auditAfter.put("decisionId", decisionId);
			auditAfter.put("commandId", created.commandId());
			auditAfter.put("deviceId", targetDevice.id());
			auditAfter.put("deviceType", targetDevice.deviceType().name());
			auditAfter.put("ruleId", plan.ruleId());
			auditAfter.put("commandType", plan.commandType().name());
			auditAfter.put("desiredState", plan.desiredState());

			this.auditPublisher
				.recordAudit(new AuditEventDraft(null, AuditActorType.SYSTEM, "AUTOMATIC_CONTROL_EXECUTED",
						"CONTROL_DECISION", decisionId, null, auditAfter, AuditOutcome.SUCCESS, null));

			log.info("Executed AUTOMATIC rule {} for house {} (policy v{}) -> cmd {} ({}) on device {}", plan.ruleId(),
					houseId, policy.getVersion(), created.commandId(), plan.commandType(), targetDevice.deviceCode());
		}
		catch (BusinessException ex) {
			recordBlockedDecision(houseId, policy.getId(), policy.getVersion(), "COMMAND_DISPATCH_REJECTED",
					"AUTOMATIC command rejected by safety validator: " + ex.getMessage(),
					buildPlanInput(reportingDeviceId, goodReadings, policy.getVersion(), plan), true);
		}
	}

	private Optional<ControlPolicyEntity> resolveActivePolicy(String houseId, String preferredPolicyId) {
		if (preferredPolicyId != null && !preferredPolicyId.isBlank()) {
			Optional<ControlPolicyEntity> pinned = this.policyRepository.findById(preferredPolicyId)
				.filter(p -> p.getHouseId().equals(houseId) && p.isActive());
			if (pinned.isPresent()) {
				return pinned;
			}
		}
		return this.policyRepository.findFirstByHouseIdAndActiveTrueOrderByVersionDesc(houseId);
	}

	private RuleEvaluationPlan evaluateRules(List<IngestedReading> goodReadings,
			Map<String, HouseThresholdSnapshot> thresholdsByMetric, PolicySettings settings,
			Optional<ControlDecisionEntity> lastAutoDecision) {
		RuleEvaluationPlan highestSeverityPlan = null;
		int highestRank = 0;

		boolean hasMonitoredReading = false;
		boolean allWithinHysteresisSafeBand = true;

		for (IngestedReading reading : goodReadings) {
			if (!isVentilationMetric(reading.metric())) {
				continue;
			}
			HouseThresholdSnapshot threshold = thresholdsByMetric.get(reading.metric().name());
			if (threshold == null) {
				continue;
			}
			hasMonitoredReading = true;
			BigDecimal value = reading.value();

			// Critical high breach -> highest priority ventilation
			if (threshold.maxCritical() != null && value.compareTo(threshold.maxCritical()) > 0) {
				allWithinHysteresisSafeBand = false;
				if (highestRank < 3) {
					int speed = clampSpeed(settings.criticalFanSpeed(), settings.minFanSpeed(), settings.maxFanSpeed());
					highestSeverityPlan = new RuleEvaluationPlan(
							"auto-critical-high-" + reading.metric().name().toLowerCase(), "CRITICAL",
							CommandType.SET_SPEED, Map.of("speed", speed),
							reading.metric().name() + " " + value + " " + reading.unit() + " exceeded maxCritical "
									+ threshold.maxCritical() + " (clamped to " + speed + "%)",
							reading.metric().name(), value);
					highestRank = 3;
				}
				continue;
			}

			// Attention high breach -> elevated ventilation
			if (threshold.maxAttention() != null && value.compareTo(threshold.maxAttention()) > 0) {
				allWithinHysteresisSafeBand = false;
				if (highestRank < 2) {
					int speed = clampSpeed(settings.attentionFanSpeed(), settings.minFanSpeed(),
							settings.maxFanSpeed());
					highestSeverityPlan = new RuleEvaluationPlan(
							"auto-attention-high-" + reading.metric().name().toLowerCase(), "WARNING",
							CommandType.SET_SPEED, Map.of("speed", speed),
							reading.metric().name() + " " + value + " " + reading.unit() + " exceeded maxAttention "
									+ threshold.maxAttention() + " (clamped to " + speed + "%)",
							reading.metric().name(), value);
					highestRank = 2;
				}
				continue;
			}

			// Critical low temperature -> minimize ventilation safely
			if (reading.metric() == SensorMetric.TEMPERATURE && threshold.minCritical() != null
					&& value.compareTo(threshold.minCritical()) < 0) {
				allWithinHysteresisSafeBand = false;
				if (highestRank < 2) {
					CommandType cmdType = settings.minFanSpeed() == 0 ? CommandType.TURN_OFF : CommandType.SET_SPEED;
					Map<String, Object> desired = cmdType == CommandType.TURN_OFF ? Map.of()
							: Map.of("speed", settings.minFanSpeed());
					highestSeverityPlan = new RuleEvaluationPlan("auto-critical-low-temperature", "CRITICAL", cmdType,
							desired,
							"TEMPERATURE " + value + " " + reading.unit() + " dropped below minCritical "
									+ threshold.minCritical() + "; reducing ventilation to safe minimum",
							reading.metric().name(), value);
					highestRank = 2;
				}
				continue;
			}

			// Attention low temperature -> step ventilation down to safe minimum
			if (reading.metric() == SensorMetric.TEMPERATURE && threshold.minAttention() != null
					&& value.compareTo(threshold.minAttention()) < 0) {
				allWithinHysteresisSafeBand = false;
				if (highestRank < 2) {
					CommandType cmdType = settings.minFanSpeed() == 0 ? CommandType.TURN_OFF : CommandType.SET_SPEED;
					Map<String, Object> desired = cmdType == CommandType.TURN_OFF ? Map.of()
							: Map.of("speed", settings.minFanSpeed());
					highestSeverityPlan = new RuleEvaluationPlan("auto-attention-low-temperature", "WARNING", cmdType,
							desired,
							"TEMPERATURE " + value + " " + reading.unit() + " dropped below minAttention "
									+ threshold.minAttention() + "; reducing ventilation to safe minimum",
							reading.metric().name(), value);
					highestRank = 2;
				}
				continue;
			}

			// Hysteresis deadband check for recovery
			BigDecimal hysteresis = BigDecimal.valueOf(settings.hysteresis());
			if (threshold.maxNormal() != null) {
				BigDecimal recoveryLimit = threshold.maxNormal().subtract(hysteresis);
				if (value.compareTo(recoveryLimit) > 0) {
					allWithinHysteresisSafeBand = false;
				}
			}
			else {
				allWithinHysteresisSafeBand = false;
			}
			if (threshold.minNormal() != null && value.compareTo(threshold.minNormal()) < 0) {
				allWithinHysteresisSafeBand = false;
			}
		}

		if (highestSeverityPlan != null) {
			return highestSeverityPlan;
		}

		// Hysteresis recovery: step ventilation back down only if last automatic action
		// was elevated
		if (hasMonitoredReading && allWithinHysteresisSafeBand && lastAutoDecision.isPresent()) {
			int prevSpeed = extractDecisionSpeed(lastAutoDecision.get());
			int targetNormalSpeed = clampSpeed(settings.normalFanSpeed(), settings.minFanSpeed(),
					settings.maxFanSpeed());
			if (prevSpeed > targetNormalSpeed) {
				CommandType cmdType = targetNormalSpeed == 0 ? CommandType.TURN_OFF : CommandType.SET_SPEED;
				Map<String, Object> desired = cmdType == CommandType.TURN_OFF ? Map.of()
						: Map.of("speed", targetNormalSpeed);
				return new RuleEvaluationPlan("auto-hysteresis-recovery", "NORMAL", cmdType, desired,
						"Monitored metrics returned below normal threshold minus hysteresis (" + settings.hysteresis()
								+ "); stepping ventilation down from " + prevSpeed + "% to " + targetNormalSpeed + "%",
						"RECOVERY", BigDecimal.valueOf(targetNormalSpeed));
			}
		}
		return null;
	}

	private RuleEvaluationPlan evaluateHeaterRules(List<IngestedReading> goodReadings,
			Map<String, HouseThresholdSnapshot> thresholdsByMetric, PolicySettings settings,
			boolean heaterCurrentlyOn) {
		HouseThresholdSnapshot threshold = thresholdsByMetric.get(SensorMetric.TEMPERATURE.name());
		if (threshold == null) {
			return null;
		}
		List<IngestedReading> tempReadings = goodReadings.stream()
			.filter(r -> r.metric() == SensorMetric.TEMPERATURE)
			.toList();
		if (tempReadings.isEmpty()) {
			return null;
		}
		IngestedReading coldest = tempReadings.stream().min((a, b) -> a.value().compareTo(b.value())).orElseThrow();
		IngestedReading hottest = tempReadings.stream().max((a, b) -> a.value().compareTo(b.value())).orElseThrow();
		BigDecimal minVal = coldest.value();
		BigDecimal maxVal = hottest.value();

		// 1. Thermal safety interlock: NEVER keep heater running if ANY zone exceeds
		// normal/attention/critical upper bounds
		BigDecimal upperLimit = threshold.maxNormal() != null ? threshold.maxNormal()
				: (threshold.maxAttention() != null ? threshold.maxAttention() : threshold.maxCritical());
		if (upperLimit != null && maxVal.compareTo(upperLimit) > 0) {
			if (heaterCurrentlyOn) {
				return new RuleEvaluationPlan("auto-heater-overheat-interlock", "CRITICAL", CommandType.TURN_OFF,
						Map.of("power", "OFF"),
						"Thermal safety interlock: TEMPERATURE " + maxVal + " " + hottest.unit()
								+ " exceeded upper bound " + upperLimit + "; forcing heater OFF",
						SensorMetric.TEMPERATURE.name(), maxVal);
			}
			return null;
		}

		// 2. Critical low temperature in ANY zone -> activate/keep heater ON
		BigDecimal targetTemp = threshold.minNormal() != null ? threshold.minNormal()
				: (threshold.minAttention() != null ? threshold.minAttention() : BigDecimal.valueOf(22.0));
		if (threshold.minCritical() != null && minVal.compareTo(threshold.minCritical()) < 0) {
			return new RuleEvaluationPlan("auto-heater-critical-low-temp", "CRITICAL", CommandType.TURN_ON,
					Map.of("power", "ON", "targetC", targetTemp.doubleValue()),
					"TEMPERATURE " + minVal + " " + coldest.unit() + " dropped below minCritical "
							+ threshold.minCritical() + "; activating heater (target " + targetTemp + " CEL)",
					SensorMetric.TEMPERATURE.name(), minVal);
		}

		// 3. Attention low temperature in ANY zone -> activate/keep heater ON
		if (threshold.minAttention() != null && minVal.compareTo(threshold.minAttention()) < 0) {
			return new RuleEvaluationPlan("auto-heater-attention-low-temp", "WARNING", CommandType.TURN_ON,
					Map.of("power", "ON", "targetC", targetTemp.doubleValue()),
					"TEMPERATURE " + minVal + " " + coldest.unit() + " dropped below minAttention "
							+ threshold.minAttention() + "; activating heater (target " + targetTemp + " CEL)",
					SensorMetric.TEMPERATURE.name(), minVal);
		}

		// 4. Hysteresis recovery: turn heater OFF only when ALL zones recovered above
		// minNormal + hysteresis
		if (heaterCurrentlyOn && threshold.minNormal() != null) {
			BigDecimal shutoffLimit = threshold.minNormal().add(BigDecimal.valueOf(settings.hysteresis()));
			if (minVal.compareTo(shutoffLimit) >= 0) {
				return new RuleEvaluationPlan("auto-heater-hysteresis-recovery", "NORMAL", CommandType.TURN_OFF,
						Map.of("power", "OFF"),
						"TEMPERATURE " + minVal + " " + coldest.unit() + " recovered above minNormal + hysteresis ("
								+ shutoffLimit + ") across all zones; turning heater OFF",
						SensorMetric.TEMPERATURE.name(), minVal);
			}
		}

		return null;
	}

	private boolean isHeaterActive(Optional<DeviceCommandDetailResponse> latestHeaterCmd) {
		if (latestHeaterCmd.isEmpty()) {
			return false;
		}
		DeviceCommandDetailResponse cmd = latestHeaterCmd.get();
		if (cmd.status() == CommandStatus.FAILED || cmd.status() == CommandStatus.TIMEOUT) {
			return false;
		}
		if (cmd.commandType() == CommandType.TURN_ON) {
			return true;
		}
		if (cmd.commandType() == CommandType.SET_TARGET) {
			Object power = cmd.desiredState() == null ? null : cmd.desiredState().get("power");
			return power == null || !"OFF".equalsIgnoreCase(String.valueOf(power));
		}
		return false;
	}

	private boolean isVentilationMetric(SensorMetric metric) {
		return metric == SensorMetric.TEMPERATURE || metric == SensorMetric.NH3 || metric == SensorMetric.AIR_QUALITY
				|| metric == SensorMetric.HUMIDITY;
	}

	private boolean isRedundantAchievedState(DeviceCommandDetailResponse latest, RuleEvaluationPlan plan) {
		if (latest.status() != CommandStatus.ACKNOWLEDGED) {
			return false;
		}
		if (latest.commandType() != plan.commandType()) {
			return false;
		}
		if (plan.commandType() == CommandType.SET_SPEED) {
			Object latestSpeed = latest.desiredState() == null ? null : latest.desiredState().get("speed");
			Object targetSpeed = plan.desiredState().get("speed");
			if (latestSpeed instanceof Number a && targetSpeed instanceof Number b) {
				return a.intValue() == b.intValue();
			}
			return false;
		}
		return true;
	}

	private int extractDecisionSpeed(ControlDecisionEntity decision) {
		if (decision == null || decision.getDecision() == null) {
			return 0;
		}
		Object cmdType = decision.getDecision().get("commandType");
		if ("TURN_OFF".equals(String.valueOf(cmdType))) {
			return 0;
		}
		Object desiredObj = decision.getDecision().get("desiredState");
		if (desiredObj instanceof Map<?, ?> desiredMap && desiredMap.get("speed") instanceof Number n) {
			return n.intValue();
		}
		return 0;
	}

	private void recordBlockedDecision(String houseId, String policyId, Integer policyVersion, String blockCode,
			String reason, Map<String, Object> inputData, boolean publishAlert) {
		String decisionId = UuidV7Generator.generate();
		Map<String, Object> decisionPayload = new LinkedHashMap<>();
		decisionPayload.put("status", "BLOCKED");
		decisionPayload.put("blockCode", blockCode);
		decisionPayload.put("reason", reason);
		if (policyVersion != null) {
			decisionPayload.put("policyVersion", policyVersion);
		}
		decisionPayload.put("safeStateReference", SAFE_STATE_REFERENCE);

		ControlDecisionEntity entity = new ControlDecisionEntity(decisionId, houseId, policyId,
				ControlModeType.AUTOMATIC, ControlTriggerType.THRESHOLD, inputData, decisionPayload);
		this.decisionRepository.save(entity);

		Map<String, Object> auditAfter = new LinkedHashMap<>();
		auditAfter.put("houseId", houseId);
		auditAfter.put("blockCode", blockCode);
		auditAfter.put("decisionId", decisionId);
		if (policyId != null) {
			auditAfter.put("policyId", policyId);
		}
		if (policyVersion != null) {
			auditAfter.put("policyVersion", policyVersion);
		}
		this.auditPublisher.recordAudit(new AuditEventDraft(null, AuditActorType.SYSTEM, "AUTOMATIC_CONTROL_BLOCKED",
				"CONTROL_DECISION", decisionId, null, auditAfter, AuditOutcome.FAILURE, reason));

		if (publishAlert) {
			Map<String, Object> evidence = new LinkedHashMap<>();
			evidence.put("source", "AUTOMATIC_CONTROL_SAFETY");
			evidence.put("blockCode", blockCode);
			evidence.put("decisionId", decisionId);
			if (policyId != null) {
				evidence.put("policyId", policyId);
			}
			if (policyVersion != null) {
				evidence.put("policyVersion", policyVersion);
			}
			this.alertPublisher.publishOrDeduplicate(new AlertDraft(AlertType.CONTROL_FAILURE, AlertSeverity.WARNING,
					houseId, null, null, "AUTOMATIC control paused (" + blockCode + ")", reason, evidence,
					"AUTO_CONTROL_BLOCKED:" + houseId + ":" + blockCode));
		}

		log.warn("Blocked AUTOMATIC control for house {} [{}]: {}", houseId, blockCode, reason);
	}

	private void recordSkippedDecision(String houseId, ControlPolicyEntity policy, String skipCode, String reason,
			Map<String, Object> inputData) {
		String decisionId = UuidV7Generator.generate();
		Map<String, Object> decisionPayload = new LinkedHashMap<>();
		decisionPayload.put("status", "SKIPPED");
		decisionPayload.put("skipCode", skipCode);
		decisionPayload.put("reason", reason);
		decisionPayload.put("policyVersion", policy.getVersion());

		ControlDecisionEntity entity = new ControlDecisionEntity(decisionId, houseId, policy.getId(),
				ControlModeType.AUTOMATIC, ControlTriggerType.THRESHOLD, inputData, decisionPayload);
		this.decisionRepository.save(entity);

		log.debug("Skipped AUTOMATIC control for house {} [{}]: {}", houseId, skipCode, reason);
	}

	private Map<String, Object> buildReadingsInput(String reportingDeviceId, List<IngestedReading> readings,
			Integer policyVersion) {
		Map<String, Object> map = new LinkedHashMap<>();
		map.put("reportingDeviceId", reportingDeviceId);
		if (policyVersion != null) {
			map.put("policyVersion", policyVersion);
		}
		List<Map<String, Object>> items = new ArrayList<>();
		if (readings != null) {
			for (IngestedReading r : readings) {
				Map<String, Object> item = new LinkedHashMap<>();
				item.put("metric", r.metric().name());
				item.put("value", r.value());
				item.put("unit", r.unit());
				item.put("quality", r.quality().name());
				if (r.zoneId() != null) {
					item.put("zoneId", r.zoneId());
				}
				items.add(item);
			}
		}
		map.put("readings", items);
		return map;
	}

	private Map<String, Object> buildPlanInput(String reportingDeviceId, List<IngestedReading> readings,
			Integer policyVersion, RuleEvaluationPlan plan) {
		Map<String, Object> map = buildReadingsInput(reportingDeviceId, readings, policyVersion);
		map.put("triggeredMetric", plan.metric());
		map.put("triggeredValue", plan.triggerValue());
		return map;
	}

	private String summarizeReadings(List<IngestedReading> readings) {
		return readings.stream()
			.map(r -> r.metric().name() + "=" + r.quality().name())
			.collect(Collectors.joining(", "));
	}

	private PolicySettings parsePolicySettings(ControlPolicyEntity policy) {
		Map<String, Object> bounds = policy.getSafetyBounds() == null ? Map.of() : policy.getSafetyBounds();
		Map<String, Object> cfg = policy.getConfig() == null ? Map.of() : policy.getConfig();

		int minSpeed = clampSpeed(extractInt(bounds, "minFanSpeed", "minSpeed", 0), 0, 100);
		int maxSpeed = clampSpeed(extractInt(bounds, "maxFanSpeed", "maxSpeed", 100), minSpeed, 100);
		double hysteresis = Math.max(0.0, extractDouble(cfg, "hysteresisC", "hysteresis", DEFAULT_HYSTERESIS));
		int cooldown = Math.max(0,
				extractInt(cfg, "cooldownSeconds", "minSwitchIntervalSeconds", DEFAULT_COOLDOWN_SECONDS));
		int manualCooldown = Math.max(0, extractInt(cfg, "manualOverrideCooldownSeconds", "manualCooldownSeconds",
				DEFAULT_MANUAL_OVERRIDE_COOLDOWN_SECONDS));
		int attentionSpeed = clampSpeed(extractInt(cfg, "attentionFanSpeed", null, DEFAULT_ATTENTION_FAN_SPEED),
				minSpeed, maxSpeed);
		int criticalSpeed = clampSpeed(extractInt(cfg, "criticalFanSpeed", null, DEFAULT_CRITICAL_FAN_SPEED), minSpeed,
				maxSpeed);
		int normalSpeed = clampSpeed(extractInt(cfg, "normalFanSpeed", null, DEFAULT_NORMAL_FAN_SPEED), minSpeed,
				maxSpeed);
		String preferredDevice = cfg.get("targetDeviceId") instanceof String s && !s.isBlank() ? s.trim() : null;
		String preferredHeaterDevice = cfg.get("heaterDeviceId") instanceof String s && !s.isBlank() ? s.trim() : null;

		return new PolicySettings(minSpeed, maxSpeed, hysteresis, cooldown, manualCooldown, attentionSpeed,
				criticalSpeed, normalSpeed, preferredDevice, preferredHeaterDevice);
	}

	private int clampSpeed(int value, int min, int max) {
		return Math.max(min, Math.min(max, value));
	}

	private int extractInt(Map<String, Object> map, String primary, String secondary, int defaultValue) {
		Object val = map.containsKey(primary) ? map.get(primary) : (secondary != null ? map.get(secondary) : null);
		return val instanceof Number n ? n.intValue() : defaultValue;
	}

	private double extractDouble(Map<String, Object> map, String primary, String secondary, double defaultValue) {
		Object val = map.containsKey(primary) ? map.get(primary) : (secondary != null ? map.get(secondary) : null);
		return val instanceof Number n ? n.doubleValue() : defaultValue;
	}

	private record PolicySettings(int minFanSpeed, int maxFanSpeed, double hysteresis, int cooldownSeconds,
			int manualOverrideCooldownSeconds, int attentionFanSpeed, int criticalFanSpeed, int normalFanSpeed,
			String preferredDeviceId, String preferredHeaterDeviceId) {
	}

	private record RuleEvaluationPlan(String ruleId, String severity, CommandType commandType,
			Map<String, Object> desiredState, String reason, String metric, BigDecimal triggerValue) {
	}

}
