package com.example.poultry.iot.service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.farm.service.HouseCatalogService.HouseDeviceLink;
import com.example.poultry.farm.service.LatestSensorProvider;
import com.example.poultry.iot.config.IotProperties;
import com.example.poultry.iot.domain.DeviceEntity;
import com.example.poultry.iot.domain.DeviceType;
import com.example.poultry.iot.domain.ReadingQuality;
import com.example.poultry.iot.domain.SensorMetric;
import com.example.poultry.iot.domain.SensorReadingEntity;
import com.example.poultry.iot.dto.request.IngestTelemetryRequest;
import com.example.poultry.iot.dto.request.TelemetryReadingItemRequest;
import com.example.poultry.iot.dto.response.IngestTelemetryResponse;
import com.example.poultry.iot.dto.response.LatestHouseSensorsResponse;
import com.example.poultry.iot.dto.response.SensorReadingResponse;
import com.example.poultry.iot.repository.DeviceRepository;
import com.example.poultry.iot.repository.SensorReadingRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TelemetryService implements LatestSensorProvider {

	private static final int LATEST_SCAN_LIMIT = 200;

	private final DeviceTokenVerifier deviceTokenVerifier;

	private final DeviceRepository deviceRepository;

	private final SensorReadingRepository sensorReadingRepository;

	private final HouseCatalogService houseCatalogService;

	private final IotProperties iotProperties;

	public TelemetryService(DeviceTokenVerifier deviceTokenVerifier, DeviceRepository deviceRepository,
			SensorReadingRepository sensorReadingRepository, HouseCatalogService houseCatalogService,
			IotProperties iotProperties) {
		this.deviceTokenVerifier = deviceTokenVerifier;
		this.deviceRepository = deviceRepository;
		this.sensorReadingRepository = sensorReadingRepository;
		this.houseCatalogService = houseCatalogService;
		this.iotProperties = iotProperties;
	}

	@Transactional
	public IngestTelemetryResponse ingestTelemetry(IngestTelemetryRequest request, String deviceToken) {
		DeviceEntity device = this.deviceTokenVerifier.authenticateDevice(request.deviceId(), deviceToken);

		String resolvedHouseId = this.houseCatalogService.resolveHouseId(request.houseId())
			.orElseThrow(() -> new BusinessException(ErrorCode.FORBIDDEN, "Device not assigned to specified house"));

		HouseDeviceLink link = this.houseCatalogService.findHouseLinkByDeviceId(device.getId())
			.filter(assigned -> assigned.houseId().equals(resolvedHouseId))
			.orElseThrow(() -> new BusinessException(ErrorCode.FORBIDDEN, "Device not assigned to specified house"));

		String normalizedZoneId = normalizeNullable(request.zoneId());
		if (device.getDeviceType() != DeviceType.GATEWAY && link.zoneId() != null && !link.zoneId().isBlank()
				&& normalizedZoneId != null && !link.zoneId().equalsIgnoreCase(normalizedZoneId)) {
			throw new BusinessException(ErrorCode.FORBIDDEN, "Device zone does not match assigned zone");
		}
		String effectiveZoneId = normalizedZoneId != null ? normalizedZoneId : link.zoneId();

		String messageId = request.messageId().trim();
		if (this.sensorReadingRepository.existsByDeviceIdAndMessageId(device.getId(), messageId)) {
			return IngestTelemetryResponse.duplicate(messageId);
		}

		Instant serverNow = Instant.now();
		long skewSeconds = Math.abs(Duration.between(request.measuredAt(), serverNow).getSeconds());
		if (skewSeconds > this.iotProperties.maxClockSkewSeconds()) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR,
					"measuredAt must be within 24 hours of server UTC time");
		}

		boolean isStale = Duration.between(request.measuredAt(), serverNow).getSeconds() > this.iotProperties
			.staleThresholdSeconds();

		List<SensorReadingEntity> entities = new ArrayList<>(request.readings().size());
		for (int i = 0; i < request.readings().size(); i++) {
			TelemetryReadingItemRequest item = request.readings().get(i);
			SensorMetric metric = item.metric();
			String normalizedUnit = item.unit().trim().toUpperCase(Locale.ROOT);
			if (!metric.getExpectedUnit().equals(normalizedUnit)) {
				throw new BusinessException(ErrorCode.VALIDATION_ERROR,
						"Invalid unit for metric " + metric.name() + ", expected " + metric.getExpectedUnit());
			}
			if (!metric.isWithinEngineeringRange(item.value())) {
				throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Value " + item.value() + " out of range for "
						+ metric.name() + " (" + metric.getMinValid() + " to " + metric.getMaxValid() + ")");
			}

			ReadingQuality quality = resolveReadingQuality(item.quality(), isStale);
			entities.add(new SensorReadingEntity(UuidV7Generator.generate(), device.getId(), resolvedHouseId,
					effectiveZoneId, messageId, request.measuredAt(), serverNow, request.sourceType(), metric,
					item.value(), normalizedUnit, quality));
		}

		this.sensorReadingRepository.saveAll(entities);
		device.markSeen(serverNow);
		this.deviceRepository.save(device);

		return IngestTelemetryResponse.accepted(messageId, entities.size());
	}

	@Transactional(readOnly = true)
	public LatestHouseSensorsResponse getLatestHouseSensors(String houseId) {
		this.houseCatalogService.requireHouseExists(houseId);
		List<SensorReadingResponse> latest = computeLatestSensors(houseId);
		return new LatestHouseSensorsResponse(houseId, latest);
	}

	@Override
	@Transactional(readOnly = true)
	public List<SensorReadingResponse> findLatestSensorsForHouse(String houseId) {
		return computeLatestSensors(houseId);
	}

	@Transactional(readOnly = true)
	public PageResponse<SensorReadingResponse> getHouseSensorHistory(String houseId, SensorMetric metric, String zoneId,
			Instant from, Instant to, Pageable pageable) {
		this.houseCatalogService.requireHouseExists(houseId);
		Specification<SensorReadingEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			predicates.add(cb.equal(root.get("houseId"), houseId));
			if (metric != null) {
				predicates.add(cb.equal(root.get("metric"), metric));
			}
			if (zoneId != null && !zoneId.isBlank()) {
				predicates.add(cb.equal(cb.upper(root.get("zoneId")), zoneId.trim().toUpperCase(Locale.ROOT)));
			}
			if (from != null) {
				predicates.add(cb.greaterThanOrEqualTo(root.get("measuredAt"), from));
			}
			if (to != null) {
				predicates.add(cb.lessThanOrEqualTo(root.get("measuredAt"), to));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};

		Page<SensorReadingEntity> page = this.sensorReadingRepository.findAll(spec, pageable);
		Map<String, String> codeByDeviceId = resolveDeviceCodes(page.getContent());
		return PageResponse
			.from(page.map(reading -> SensorReadingResponse.from(reading, codeByDeviceId.get(reading.getDeviceId()))));
	}

	private List<SensorReadingResponse> computeLatestSensors(String houseId) {
		List<SensorReadingEntity> recent = this.sensorReadingRepository.findRecentByHouseId(houseId,
				PageRequest.of(0, LATEST_SCAN_LIMIT));
		if (recent.isEmpty()) {
			return List.of();
		}
		Map<String, String> codeByDeviceId = resolveDeviceCodes(recent);
		Map<String, SensorReadingResponse> latestByStream = new LinkedHashMap<>();
		for (SensorReadingEntity reading : recent) {
			String streamKey = reading.getDeviceId() + "|" + (reading.getZoneId() == null ? "" : reading.getZoneId())
					+ "|" + reading.getMetric().name();
			latestByStream.putIfAbsent(streamKey,
					SensorReadingResponse.from(reading, codeByDeviceId.get(reading.getDeviceId())));
		}
		return List.copyOf(latestByStream.values());
	}

	private Map<String, String> resolveDeviceCodes(List<SensorReadingEntity> readings) {
		Set<String> deviceIds = readings.stream().map(SensorReadingEntity::getDeviceId).collect(Collectors.toSet());
		if (deviceIds.isEmpty()) {
			return Map.of();
		}
		return this.deviceRepository.findAllById(deviceIds)
			.stream()
			.collect(Collectors.toMap(DeviceEntity::getId, DeviceEntity::getDeviceCode));
	}

	private ReadingQuality resolveReadingQuality(ReadingQuality requested, boolean isStale) {
		ReadingQuality base = requested == null ? ReadingQuality.GOOD : requested;
		if (base == ReadingQuality.BAD) {
			return ReadingQuality.BAD;
		}
		return isStale ? ReadingQuality.STALE : base;
	}

	private String normalizeNullable(String raw) {
		if (raw == null || raw.isBlank()) {
			return null;
		}
		return raw.trim();
	}

}
