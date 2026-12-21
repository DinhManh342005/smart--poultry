package com.example.poultry.iot.service;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.example.poultry.alert.domain.AlertSeverity;
import com.example.poultry.alert.domain.AlertType;
import com.example.poultry.alert.service.AlertPublisher;
import com.example.poultry.alert.service.AlertPublisher.AlertDraft;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.farm.service.HouseCatalogService.HouseDeviceLink;
import com.example.poultry.farm.service.HouseCatalogService.HouseThresholdSnapshot;
import com.example.poultry.farm.service.LatestSensorProvider;
import com.example.poultry.iot.config.IotProperties;
import com.example.poultry.iot.domain.DeviceEntity;
import com.example.poultry.iot.domain.DeviceType;
import com.example.poultry.iot.domain.ReadingQuality;
import com.example.poultry.iot.domain.SensorMetric;
import com.example.poultry.iot.domain.SensorReadingEntity;
import com.example.poultry.iot.domain.TelemetrySourceType;
import com.example.poultry.iot.dto.request.IngestTelemetryRequest;
import com.example.poultry.iot.dto.request.TelemetryReadingItemRequest;
import com.example.poultry.iot.dto.response.IngestTelemetryResponse;
import com.example.poultry.iot.dto.response.LatestHouseSensorsResponse;
import com.example.poultry.iot.dto.response.SensorReadingResponse;
import com.example.poultry.iot.repository.DeviceRepository;
import com.example.poultry.iot.repository.SensorReadingRepository;
import com.example.poultry.iot.service.AutomaticTelemetryEvaluator.IngestedReading;
import com.example.poultry.simulation.service.SimulationClockService;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TelemetryService implements LatestSensorProvider, TelemetryQueryService {

	private static final Logger log = LoggerFactory.getLogger(TelemetryService.class);

	private static final int LATEST_SCAN_LIMIT = 200;

	private final DeviceTokenVerifier deviceTokenVerifier;

	private final DeviceRepository deviceRepository;

	private final SensorReadingRepository sensorReadingRepository;

	private final HouseCatalogService houseCatalogService;

	private final IotProperties iotProperties;

	private final AlertPublisher alertPublisher;

	private final HouseAccessService houseAccessService;

	private final SimulationClockService simulationClockService;

	private final ObjectProvider<AutomaticTelemetryEvaluator> automaticTelemetryEvaluatorProvider;

	public TelemetryService(DeviceTokenVerifier deviceTokenVerifier, DeviceRepository deviceRepository,
			SensorReadingRepository sensorReadingRepository, HouseCatalogService houseCatalogService,
			IotProperties iotProperties, AlertPublisher alertPublisher, HouseAccessService houseAccessService,
			SimulationClockService simulationClockService,
			ObjectProvider<AutomaticTelemetryEvaluator> automaticTelemetryEvaluatorProvider) {
		this.deviceTokenVerifier = deviceTokenVerifier;
		this.deviceRepository = deviceRepository;
		this.sensorReadingRepository = sensorReadingRepository;
		this.houseCatalogService = houseCatalogService;
		this.iotProperties = iotProperties;
		this.alertPublisher = alertPublisher;
		this.houseAccessService = houseAccessService;
		this.simulationClockService = simulationClockService;
		this.automaticTelemetryEvaluatorProvider = automaticTelemetryEvaluatorProvider;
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
		boolean simulatedClock = this.simulationClockService.isSimulated();
		Instant referenceNow = simulatedClock ? this.simulationClockService.currentInstant() : serverNow;
		long skewSeconds = Math.abs(Duration.between(request.measuredAt(), referenceNow).getSeconds());
		if (skewSeconds > this.iotProperties.maxClockSkewSeconds()) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "measuredAt must be within 24 hours of "
					+ (simulatedClock ? "simulation" : "server") + " UTC time");
		}

		boolean isStale = Duration.between(request.measuredAt(), referenceNow).getSeconds() > this.iotProperties
			.staleThresholdSeconds();
		TelemetrySourceType effectiveSourceType = simulatedClock ? TelemetrySourceType.SIMULATED : request.sourceType();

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
					effectiveZoneId, messageId, request.measuredAt(), serverNow, effectiveSourceType, metric,
					item.value(), normalizedUnit, quality));
		}

		this.sensorReadingRepository.saveAll(entities);
		device.markSeen(serverNow);
		this.deviceRepository.save(device);

		evaluateThresholdAndQualityAlerts(resolvedHouseId, device, entities);

		AutomaticTelemetryEvaluator evaluator = this.automaticTelemetryEvaluatorProvider.getIfAvailable();
		if (evaluator != null) {
			List<IngestedReading> snapshots = entities.stream()
				.map(e -> new IngestedReading(e.getMetric(), e.getValue(), e.getUnit(), e.getQualityStatus(),
						e.getZoneId(), e.getMeasuredAt()))
				.toList();
			try {
				evaluator.evaluateOnTelemetry(resolvedHouseId, device.getId(), snapshots, referenceNow);
			}
			catch (RuntimeException ex) {
				log.error("Automatic control evaluation failed after telemetry ingest for house {}: {}",
						resolvedHouseId, ex.getMessage(), ex);
			}
		}

		return IngestTelemetryResponse.accepted(messageId, entities.size());
	}

	@Transactional(readOnly = true)
	public LatestHouseSensorsResponse getLatestHouseSensors(String houseId) {
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);
		List<SensorReadingResponse> latest = computeLatestSensors(houseId);
		return new LatestHouseSensorsResponse(houseId, latest);
	}

	@Override
	@Transactional(readOnly = true)
	public List<SensorReadingResponse> findLatestSensorsForHouse(String houseId) {
		return computeLatestSensors(houseId);
	}

	@Override
	@Transactional(readOnly = true)
	public List<SensorPoint> listNonStaleSeries(String houseId, SensorMetric metric, Instant from, Instant to,
			int maxPoints) {
		Specification<SensorReadingEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			predicates.add(cb.equal(root.get("houseId"), houseId));
			predicates.add(cb.equal(root.get("metric"), metric));
			predicates.add(cb.notEqual(root.get("qualityStatus"), ReadingQuality.STALE));
			if (from != null) {
				predicates.add(cb.greaterThanOrEqualTo(root.get("measuredAt"), from));
			}
			if (to != null) {
				predicates.add(cb.lessThanOrEqualTo(root.get("measuredAt"), to));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};
		PageRequest pageable = PageRequest.of(0, Math.max(1, maxPoints),
				Sort.by(Sort.Direction.DESC, "measuredAt", "receivedAt"));
		List<SensorReadingEntity> recentDesc = new ArrayList<>(
				this.sensorReadingRepository.findAll(spec, pageable).getContent());
		Collections.reverse(recentDesc);
		return recentDesc.stream()
			.map(r -> new SensorPoint(r.getMeasuredAt(), r.getValue(), r.getUnit(), r.getQualityStatus()))
			.toList();
	}

	@Override
	@Transactional(readOnly = true)
	public List<LatestSensorSnapshot> listLatestNonStaleSensors(String houseId) {
		return computeLatestSensors(houseId).stream()
			.filter(r -> r.qualityStatus() != ReadingQuality.STALE)
			.map(r -> new LatestSensorSnapshot(r.metric(), r.value(), r.unit(), r.measuredAt(), r.qualityStatus(),
					r.zoneId()))
			.toList();
	}

	@Transactional(readOnly = true)
	public PageResponse<SensorReadingResponse> getHouseSensorHistory(String houseId, SensorMetric metric, String zoneId,
			Instant from, Instant to, Pageable pageable) {
		this.houseAccessService.requireHouseAccess(houseId);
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
		List<SensorReadingResponse> sorted = new ArrayList<>(latestByStream.values());
		sorted.sort(Comparator
			.comparing((SensorReadingResponse r) -> r.zoneId() == null || r.zoneId().isBlank() ? "\uffff" : r.zoneId(),
					String.CASE_INSENSITIVE_ORDER)
			.thenComparingInt(r -> metricDisplayOrder(r.metric()))
			.thenComparing(r -> r.deviceCode() == null ? "" : r.deviceCode(), String.CASE_INSENSITIVE_ORDER));
		return List.copyOf(sorted);
	}

	private static int metricDisplayOrder(SensorMetric metric) {
		return switch (metric) {
			case TEMPERATURE -> 0;
			case HUMIDITY -> 1;
			case NH3 -> 2;
			case AIR_QUALITY -> 3;
			case CO2 -> 4;
			case LIGHT_INTENSITY -> 5;
		};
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

	private void evaluateThresholdAndQualityAlerts(String houseId, DeviceEntity device,
			List<SensorReadingEntity> readings) {
		Map<String, HouseThresholdSnapshot> thresholdsByMetric = this.houseCatalogService.getHouseThresholds(houseId)
			.stream()
			.collect(Collectors.toMap(HouseThresholdSnapshot::metric, Function.identity(), (a, b) -> a));

		for (SensorReadingEntity reading : readings) {
			if (reading.getQualityStatus() == ReadingQuality.STALE) {
				continue;
			}
			String zoneKey = (reading.getZoneId() == null || reading.getZoneId().isBlank()) ? "HOUSE"
					: reading.getZoneId();

			if (reading.getQualityStatus() == ReadingQuality.BAD) {
				Map<String, Object> evidence = new LinkedHashMap<>();
				evidence.put("source", "TELEMETRY_QUALITY");
				evidence.put("metric", reading.getMetric().name());
				evidence.put("zoneId", reading.getZoneId());
				evidence.put("measuredAt", reading.getMeasuredAt().toString());
				evidence.put("sourceType", reading.getSourceType().name());
				String dedupKey = "DATA_QUALITY:" + houseId + ":" + device.getId() + ":" + reading.getMetric().name();
				this.alertPublisher.publishOrDeduplicate(new AlertDraft(AlertType.DATA_QUALITY, AlertSeverity.WARNING,
						houseId, null, device.getId(), "Sensor reported BAD quality for " + reading.getMetric().name(),
						"Device " + device.getDeviceCode() + " reported BAD reading quality.", evidence, dedupKey));
				continue;
			}

			HouseThresholdSnapshot threshold = thresholdsByMetric.get(reading.getMetric().name());
			if (threshold == null) {
				continue;
			}

			AlertSeverity severity = evaluateThresholdBreach(reading.getValue(), threshold);
			if (severity == null) {
				continue;
			}

			Map<String, Object> thresholdInfo = new LinkedHashMap<>();
			thresholdInfo.put("minNormal", threshold.minNormal());
			thresholdInfo.put("maxNormal", threshold.maxNormal());
			thresholdInfo.put("minAttention", threshold.minAttention());
			thresholdInfo.put("maxAttention", threshold.maxAttention());
			thresholdInfo.put("minCritical", threshold.minCritical());
			thresholdInfo.put("maxCritical", threshold.maxCritical());

			Map<String, Object> evidence = new LinkedHashMap<>();
			evidence.put("source", "TELEMETRY_THRESHOLD");
			evidence.put("metric", reading.getMetric().name());
			evidence.put("value", reading.getValue());
			evidence.put("unit", reading.getUnit());
			evidence.put("zoneId", reading.getZoneId());
			evidence.put("measuredAt", reading.getMeasuredAt().toString());
			evidence.put("sourceType", reading.getSourceType().name());
			evidence.put("threshold", thresholdInfo);

			String dedupKey = "THRESHOLD:" + houseId + ":" + zoneKey + ":" + reading.getMetric().name();
			String title = reading.getMetric().name() + " threshold exceeded (" + reading.getValue() + " "
					+ reading.getUnit() + ")";
			String description = "Measured " + reading.getMetric().name() + " = " + reading.getValue() + " "
					+ reading.getUnit() + " in zone " + zoneKey + " exceeded configured " + severity.name()
					+ " bounds.";

			this.alertPublisher.publishOrDeduplicate(new AlertDraft(AlertType.THRESHOLD_EXCEEDED, severity, houseId,
					null, device.getId(), title, description, evidence, dedupKey));
		}
	}

	private AlertSeverity evaluateThresholdBreach(BigDecimal value, HouseThresholdSnapshot t) {
		if ((t.minCritical() != null && value.compareTo(t.minCritical()) < 0)
				|| (t.maxCritical() != null && value.compareTo(t.maxCritical()) > 0)) {
			return AlertSeverity.CRITICAL;
		}
		if ((t.minAttention() != null && value.compareTo(t.minAttention()) < 0)
				|| (t.maxAttention() != null && value.compareTo(t.maxAttention()) > 0)) {
			return AlertSeverity.WARNING;
		}
		if ((t.minNormal() != null && value.compareTo(t.minNormal()) < 0)
				|| (t.maxNormal() != null && value.compareTo(t.maxNormal()) > 0)) {
			return AlertSeverity.INFO;
		}
		return null;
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
