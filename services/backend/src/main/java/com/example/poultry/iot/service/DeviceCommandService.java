package com.example.poultry.iot.service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import com.example.poultry.audit.domain.AuditActorType;
import com.example.poultry.audit.domain.AuditOutcome;
import com.example.poultry.audit.service.AuditPublisher;
import com.example.poultry.audit.service.AuditPublisher.AuditEventDraft;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.farm.service.HouseCatalogService.HouseDeviceLink;
import com.example.poultry.iot.config.IotProperties;
import com.example.poultry.iot.domain.CommandAckStatus;
import com.example.poultry.iot.domain.CommandSourceMode;
import com.example.poultry.iot.domain.CommandStatus;
import com.example.poultry.iot.domain.CommandType;
import com.example.poultry.iot.domain.DeviceCommandEntity;
import com.example.poultry.iot.domain.DeviceEntity;
import com.example.poultry.iot.domain.DeviceStatus;
import com.example.poultry.iot.dto.request.AckDeviceCommandRequest;
import com.example.poultry.iot.dto.request.CreateDeviceCommandRequest;
import com.example.poultry.iot.dto.response.CommandAckResponse;
import com.example.poultry.iot.dto.response.CommandCreatedResponse;
import com.example.poultry.iot.dto.response.DeviceCommandDetailResponse;
import com.example.poultry.iot.dto.response.PendingDeviceCommandResponse;
import com.example.poultry.iot.repository.DeviceCommandRepository;
import com.example.poultry.iot.repository.DeviceRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeviceCommandService {

	private static final Logger log = LoggerFactory.getLogger(DeviceCommandService.class);

	private static final List<CommandStatus> IN_FLIGHT_STATUSES = List.of(CommandStatus.PENDING, CommandStatus.SENT);

	private final DeviceTokenVerifier deviceTokenVerifier;

	private final DeviceRepository deviceRepository;

	private final DeviceCommandRepository deviceCommandRepository;

	private final IotProperties iotProperties;

	private final HouseCatalogService houseCatalogService;

	private final AuditPublisher auditPublisher;

	private final HouseAccessService houseAccessService;

	public DeviceCommandService(DeviceTokenVerifier deviceTokenVerifier, DeviceRepository deviceRepository,
			DeviceCommandRepository deviceCommandRepository, IotProperties iotProperties,
			HouseCatalogService houseCatalogService, AuditPublisher auditPublisher,
			HouseAccessService houseAccessService) {
		this.deviceTokenVerifier = deviceTokenVerifier;
		this.deviceRepository = deviceRepository;
		this.deviceCommandRepository = deviceCommandRepository;
		this.iotProperties = iotProperties;
		this.houseCatalogService = houseCatalogService;
		this.auditPublisher = auditPublisher;
		this.houseAccessService = houseAccessService;
	}

	@Transactional
	public CommandCreatedResponse createCommand(String deviceIdOrCode, CreateDeviceCommandRequest request,
			String headerIdempotencyKey, String actorUserId) {
		if (request.sourceMode() == CommandSourceMode.AUTOMATIC) {
			this.auditPublisher.recordAudit(new AuditEventDraft(actorUserId, AuditActorType.USER,
					"DEVICE_COMMAND_BLOCKED", "DEVICE", null, null,
					Map.of("device", deviceIdOrCode, "sourceMode", "AUTOMATIC"), AuditOutcome.FAILURE,
					"Direct AUTOMATIC commands are not allowed; enable AUTOMATIC mode with an active control policy"));
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Direct AUTOMATIC commands are not allowed; enable AUTOMATIC mode with an active control policy");
		}

		String effectiveIdempotencyKey = resolveIdempotencyKey(headerIdempotencyKey, request.idempotencyKey());
		DeviceEntity device = this.deviceTokenVerifier.resolveDeviceOrThrowNotFound(deviceIdOrCode);
		requireDeviceHouseAccess(device.getId());

		Optional<DeviceCommandEntity> existingByKey = this.deviceCommandRepository
			.findByIdempotencyKey(effectiveIdempotencyKey);
		if (existingByKey.isPresent()) {
			DeviceCommandEntity existing = existingByKey.get();
			if (!existing.getDeviceId().equals(device.getId())) {
				throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
						"Idempotency key is already used for another device");
			}
			return CommandCreatedResponse.from(existing);
		}

		validateDesiredState(request.commandType(), request.desiredState());

		Instant now = Instant.now();
		List<DeviceCommandEntity> activeCommands = expireStaleInFlightCommands(device.getId(), now);
		if (!activeCommands.isEmpty()) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
					"Device already has an active pending command; wait for ACK or timeout");
		}

		DeviceCommandEntity command = new DeviceCommandEntity(UuidV7Generator.generate(), device.getId(),
				request.commandType(), request.desiredState() == null ? Map.of() : request.desiredState(),
				request.sourceMode(), effectiveIdempotencyKey, actorUserId, now);
		this.deviceCommandRepository.save(command);

		this.auditPublisher.recordAudit(new AuditEventDraft(actorUserId, AuditActorType.USER, "DEVICE_COMMAND_CREATED",
				"DEVICE_COMMAND", command.getId(), null,
				Map.of("deviceId", device.getId(), "commandType", command.getCommandType().name(), "sourceMode",
						command.getSourceMode().name(), "desiredState", command.getDesiredState()),
				AuditOutcome.SUCCESS, null));

		log.info("Created command {} ({}) for device {} by actor {}", command.getId(), command.getCommandType(),
				device.getId(), actorUserId);
		return CommandCreatedResponse.from(command);
	}

	@Transactional
	public CommandCreatedResponse createAutomaticCommand(String deviceId, CommandType commandType,
			Map<String, Object> desiredState, String idempotencyKey, Instant issuedAt) {
		String effectiveKey = resolveIdempotencyKey(idempotencyKey, null);
		DeviceEntity device = this.deviceTokenVerifier.resolveDeviceOrThrowNotFound(deviceId);
		if (device.getStatus() != DeviceStatus.ONLINE) {
			throw new BusinessException(ErrorCode.DEVICE_UNAVAILABLE,
					"Cannot dispatch AUTOMATIC command to non-ONLINE device " + device.getDeviceCode() + " (status="
							+ device.getStatus() + ")");
		}

		Optional<DeviceCommandEntity> existingByKey = this.deviceCommandRepository.findByIdempotencyKey(effectiveKey);
		if (existingByKey.isPresent()) {
			DeviceCommandEntity existing = existingByKey.get();
			if (!existing.getDeviceId().equals(device.getId())) {
				throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
						"Idempotency key is already used for another device");
			}
			return CommandCreatedResponse.from(existing);
		}

		validateDesiredState(commandType, desiredState);

		Instant now = issuedAt == null ? Instant.now() : issuedAt;
		List<DeviceCommandEntity> activeCommands = expireStaleInFlightCommands(device.getId(), now);
		if (!activeCommands.isEmpty()) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
					"Device already has an active pending command; wait for ACK or timeout");
		}

		DeviceCommandEntity command = new DeviceCommandEntity(UuidV7Generator.generate(), device.getId(), commandType,
				desiredState == null ? Map.of() : desiredState, CommandSourceMode.AUTOMATIC, effectiveKey, null, now);
		this.deviceCommandRepository.save(command);

		this.auditPublisher.recordAudit(new AuditEventDraft(null, AuditActorType.SYSTEM, "DEVICE_COMMAND_CREATED",
				"DEVICE_COMMAND", command.getId(), null,
				Map.of("deviceId", device.getId(), "commandType", command.getCommandType().name(), "sourceMode",
						CommandSourceMode.AUTOMATIC.name(), "desiredState", command.getDesiredState()),
				AuditOutcome.SUCCESS, null));

		log.info("Created AUTOMATIC command {} ({}) for device {}", command.getId(), command.getCommandType(),
				device.getId());
		return CommandCreatedResponse.from(command);
	}

	@Transactional(readOnly = true)
	public Optional<DeviceCommandDetailResponse> findLatestCommand(String deviceId) {
		return this.deviceCommandRepository.findFirstByDeviceIdOrderByIssuedAtDesc(deviceId)
			.map(DeviceCommandDetailResponse::from);
	}

	@Transactional(readOnly = true)
	public Optional<DeviceCommandDetailResponse> findLatestManualCommand(String deviceId) {
		return this.deviceCommandRepository
			.findFirstByDeviceIdAndSourceModeOrderByIssuedAtDesc(deviceId, CommandSourceMode.MANUAL)
			.map(DeviceCommandDetailResponse::from);
	}

	@Transactional
	public boolean hasActiveInFlightCommand(String deviceId, Instant now) {
		Instant effectiveNow = now == null ? Instant.now() : now;
		return !expireStaleInFlightCommands(deviceId, effectiveNow).isEmpty();
	}

	@Transactional(readOnly = true)
	public PageResponse<DeviceCommandDetailResponse> listDeviceCommands(String deviceIdOrCode, Pageable pageable) {
		DeviceEntity device = this.deviceTokenVerifier.resolveDeviceOrThrowNotFound(deviceIdOrCode);
		requireDeviceHouseAccess(device.getId());
		return PageResponse
			.from(this.deviceCommandRepository.findByDeviceIdOrderByIssuedAtDesc(device.getId(), pageable)
				.map(DeviceCommandDetailResponse::from));
	}

	@Transactional(readOnly = true)
	public PageResponse<DeviceCommandDetailResponse> listCommandHistory(String houseId, String deviceIdOrCode,
			Pageable pageable) {
		if (deviceIdOrCode != null && !deviceIdOrCode.isBlank()) {
			return listDeviceCommands(deviceIdOrCode.trim(), pageable);
		}
		if (houseId != null && !houseId.isBlank()) {
			String normalizedHouseId = houseId.trim();
			this.houseAccessService.requireHouseAccess(normalizedHouseId);
			this.houseCatalogService.requireHouseExists(normalizedHouseId);
			List<String> deviceIds = this.houseCatalogService.listDeviceIdsByHouseId(normalizedHouseId);
			if (deviceIds.isEmpty()) {
				return new PageResponse<>(List.of(), 0L, 0, pageable.getPageNumber(), pageable.getPageSize());
			}
			return PageResponse
				.from(this.deviceCommandRepository.findByDeviceIdInOrderByIssuedAtDesc(deviceIds, pageable)
					.map(DeviceCommandDetailResponse::from));
		}
		if (this.houseAccessService.isHouseScopedUser()) {
			Set<String> assignedHouseIds = this.houseAccessService.getAssignedHouseIds();
			if (assignedHouseIds.isEmpty()) {
				return new PageResponse<>(List.of(), 0L, 0, pageable.getPageNumber(), pageable.getPageSize());
			}
			List<String> deviceIds = this.houseCatalogService.listDeviceIdsByHouseIds(assignedHouseIds);
			if (deviceIds.isEmpty()) {
				return new PageResponse<>(List.of(), 0L, 0, pageable.getPageNumber(), pageable.getPageSize());
			}
			return PageResponse
				.from(this.deviceCommandRepository.findByDeviceIdInOrderByIssuedAtDesc(deviceIds, pageable)
					.map(DeviceCommandDetailResponse::from));
		}
		return PageResponse.from(this.deviceCommandRepository.findAllByOrderByIssuedAtDesc(pageable)
			.map(DeviceCommandDetailResponse::from));
	}

	@Transactional
	public List<PendingDeviceCommandResponse> pollPendingCommands(String deviceIdOrCode, String deviceToken) {
		DeviceEntity device = this.deviceTokenVerifier.authenticateDevice(deviceIdOrCode, deviceToken);
		Instant now = Instant.now();
		List<DeviceCommandEntity> activeCommands = expireStaleInFlightCommands(device.getId(), now);

		for (DeviceCommandEntity cmd : activeCommands) {
			if (cmd.getStatus() == CommandStatus.PENDING) {
				cmd.markSent(now);
				this.deviceCommandRepository.save(cmd);
			}
		}
		device.markSeen(now);
		this.deviceRepository.save(device);

		return activeCommands.stream().map(PendingDeviceCommandResponse::from).toList();
	}

	@Transactional
	public CommandAckResponse acknowledgeCommand(String deviceIdOrCode, String commandId,
			AckDeviceCommandRequest request, String deviceToken) {
		DeviceEntity device = this.deviceTokenVerifier.authenticateDevice(deviceIdOrCode, deviceToken);
		DeviceCommandEntity command = this.deviceCommandRepository.findById(commandId)
			.filter(cmd -> cmd.getDeviceId().equals(device.getId()))
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Command not found for device"));

		if (request.status() == CommandAckStatus.FAILED
				&& (request.failureReason() == null || request.failureReason().isBlank())) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR,
					"failureReason is required when ACK status is FAILED");
		}

		Instant now = Instant.now();
		if (!command.isTerminal()) {
			if (request.status() == CommandAckStatus.ACKNOWLEDGED) {
				command.markAcknowledged(request.actualState(),
						request.executedAt() == null ? now : request.executedAt());
			}
			else {
				command.markFailed(request.failureReason().trim(), request.actualState(),
						request.executedAt() == null ? now : request.executedAt());
			}
			this.deviceCommandRepository.save(command);
			log.info("Command {} on device {} transitioned to {}", command.getId(), device.getId(),
					command.getStatus());
		}

		device.markSeen(now);
		this.deviceRepository.save(device);
		return new CommandAckResponse(command.getId(), command.getStatus());
	}

	private void requireDeviceHouseAccess(String deviceId) {
		if (!this.houseAccessService.isHouseScopedUser()) {
			return;
		}
		String houseId = this.houseCatalogService.findHouseLinkByDeviceId(deviceId)
			.map(HouseDeviceLink::houseId)
			.orElse(null);
		this.houseAccessService.requireHouseAccess(houseId);
	}

	private List<DeviceCommandEntity> expireStaleInFlightCommands(String deviceId, Instant now) {
		List<DeviceCommandEntity> inFlight = this.deviceCommandRepository
			.findByDeviceIdAndStatusInOrderByIssuedAtAsc(deviceId, IN_FLIGHT_STATUSES);
		List<DeviceCommandEntity> stillActive = new ArrayList<>();
		long timeoutSeconds = this.iotProperties.commandTimeoutSeconds();
		for (DeviceCommandEntity cmd : inFlight) {
			if (Duration.between(cmd.getIssuedAt(), now).getSeconds() > timeoutSeconds) {
				cmd.markTimedOut(now);
				this.deviceCommandRepository.save(cmd);
				log.warn("Command {} for device {} timed out", cmd.getId(), deviceId);
			}
			else {
				stillActive.add(cmd);
			}
		}
		return stillActive;
	}

	private String resolveIdempotencyKey(String headerKey, String bodyKey) {
		String candidate = (headerKey != null && !headerKey.isBlank()) ? headerKey.trim()
				: (bodyKey != null && !bodyKey.isBlank() ? bodyKey.trim() : null);
		if (candidate == null) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR,
					"idempotencyKey (header Idempotency-Key or request body) is required");
		}
		if (candidate.length() > 100) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "idempotencyKey must not exceed 100 characters");
		}
		return candidate;
	}

	private void validateDesiredState(CommandType commandType, Map<String, Object> desiredState) {
		if (commandType == CommandType.SET_SPEED) {
			if (desiredState == null || !(desiredState.get("speed") instanceof Number speedNumber)) {
				throw new BusinessException(ErrorCode.VALIDATION_ERROR,
						"desiredState.speed (0..100) is required for SET_SPEED");
			}
			double speed = speedNumber.doubleValue();
			if (speed < 0.0 || speed > 100.0) {
				throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"desiredState.speed must be between 0 and 100");
			}
		}
		if (commandType == CommandType.SET_TARGET && desiredState != null && desiredState.get("targetC") != null) {
			if (!(desiredState.get("targetC") instanceof Number targetNumber)) {
				throw new BusinessException(ErrorCode.VALIDATION_ERROR,
						"desiredState.targetC must be a numeric Celsius value");
			}
			double targetC = targetNumber.doubleValue();
			if (targetC < 10.0 || targetC > 45.0) {
				throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"desiredState.targetC must be between 10 and 45 CEL");
			}
		}
	}

}
