package com.example.poultry.farm.service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.domain.FarmEntity;
import com.example.poultry.farm.domain.FarmStatus;
import com.example.poultry.farm.domain.HouseDeviceEntity;
import com.example.poultry.farm.domain.HouseEntity;
import com.example.poultry.farm.domain.HouseStatus;
import com.example.poultry.farm.domain.HouseThresholdEntity;
import com.example.poultry.farm.dto.request.CreateFarmRequest;
import com.example.poultry.farm.dto.request.CreateHouseRequest;
import com.example.poultry.farm.dto.request.UpdateFarmRequest;
import com.example.poultry.farm.dto.request.UpdateHouseRequest;
import com.example.poultry.farm.dto.request.UpsertHouseThresholdRequest;
import com.example.poultry.farm.dto.response.FarmResponse;
import com.example.poultry.farm.dto.response.HouseOverviewResponse;
import com.example.poultry.farm.dto.response.HouseResponse;
import com.example.poultry.farm.dto.response.HouseThresholdResponse;
import com.example.poultry.farm.repository.FarmRepository;
import com.example.poultry.farm.repository.HouseDeviceRepository;
import com.example.poultry.farm.repository.HouseRepository;
import com.example.poultry.farm.repository.HouseThresholdRepository;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FarmService implements HouseCatalogService {

	private static final Logger log = LoggerFactory.getLogger(FarmService.class);

	private final FarmRepository farmRepository;

	private final HouseRepository houseRepository;

	private final HouseThresholdRepository houseThresholdRepository;

	private final HouseDeviceRepository houseDeviceRepository;

	private final JdbcTemplate jdbcTemplate;

	private final ObjectProvider<LatestSensorProvider> latestSensorProvider;

	private final ObjectProvider<ActiveFlockProvider> activeFlockProvider;

	private final HouseAccessService houseAccessService;

	public FarmService(FarmRepository farmRepository, HouseRepository houseRepository,
			HouseThresholdRepository houseThresholdRepository, HouseDeviceRepository houseDeviceRepository,
			JdbcTemplate jdbcTemplate, ObjectProvider<LatestSensorProvider> latestSensorProvider,
			ObjectProvider<ActiveFlockProvider> activeFlockProvider, HouseAccessService houseAccessService) {
		this.farmRepository = farmRepository;
		this.houseRepository = houseRepository;
		this.houseThresholdRepository = houseThresholdRepository;
		this.houseDeviceRepository = houseDeviceRepository;
		this.jdbcTemplate = jdbcTemplate;
		this.latestSensorProvider = latestSensorProvider;
		this.activeFlockProvider = activeFlockProvider;
		this.houseAccessService = houseAccessService;
	}

	@Transactional(readOnly = true)
	public PageResponse<FarmResponse> listFarms(String name, FarmStatus status, Pageable pageable) {
		Specification<FarmEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (name != null && !name.isBlank()) {
				predicates.add(cb.like(cb.lower(root.get("name")), "%" + name.trim().toLowerCase(Locale.ROOT) + "%"));
			}
			if (status != null) {
				predicates.add(cb.equal(root.get("status"), status));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};
		return PageResponse.from(this.farmRepository.findAll(spec, pageable).map(FarmResponse::from));
	}

	@Transactional
	public FarmResponse createFarm(CreateFarmRequest request) {
		String normalizedCode = request.code().trim().toUpperCase(Locale.ROOT);
		if (this.farmRepository.existsByCodeIgnoreCase(normalizedCode)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "Farm code already exists");
		}
		FarmEntity farm = new FarmEntity(UuidV7Generator.generate(), normalizedCode, request.name().trim(),
				request.address(), request.latitude(), request.longitude(), request.status());
		this.farmRepository.save(farm);
		log.info("Created farm {} ({})", farm.getId(), farm.getCode());
		return FarmResponse.from(farm);
	}

	@Transactional(readOnly = true)
	public FarmResponse getFarm(String farmId) {
		return FarmResponse.from(findFarmOrThrow(farmId));
	}

	@Transactional
	public FarmResponse updateFarm(String farmId, UpdateFarmRequest request) {
		FarmEntity farm = findFarmOrThrow(farmId);
		farm.updateDetails(request.name() == null ? null : request.name().trim(), request.address(), request.latitude(),
				request.longitude(), request.status());
		this.farmRepository.save(farm);
		log.info("Updated farm {}", farm.getId());
		return FarmResponse.from(farm);
	}

	@Transactional(readOnly = true)
	public PageResponse<HouseResponse> listHouses(String farmId, HouseStatus status, Pageable pageable) {
		final Set<String> scopedHouseIds;
		if (this.houseAccessService.isHouseScopedUser()) {
			scopedHouseIds = this.houseAccessService.getAssignedHouseIds();
			if (scopedHouseIds.isEmpty()) {
				return new PageResponse<>(List.of(), 0L, 0, pageable.getPageNumber(), pageable.getPageSize());
			}
		}
		else {
			scopedHouseIds = null;
		}
		Specification<HouseEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (scopedHouseIds != null) {
				predicates.add(root.get("id").in(scopedHouseIds));
			}
			if (farmId != null && !farmId.isBlank()) {
				predicates.add(cb.equal(root.get("farmId"), farmId.trim()));
			}
			if (status != null) {
				predicates.add(cb.equal(root.get("status"), status));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};
		Page<HouseEntity> houses = this.houseRepository.findAll(spec, pageable);
		Set<String> farmIds = houses.getContent().stream().map(HouseEntity::getFarmId).collect(Collectors.toSet());
		Map<String, FarmEntity> farmsById = farmIds.isEmpty() ? Map.of()
				: this.farmRepository.findAllById(farmIds)
					.stream()
					.collect(Collectors.toMap(FarmEntity::getId, Function.identity()));

		return PageResponse.from(houses.map(house -> {
			FarmEntity farm = farmsById.get(house.getFarmId());
			return HouseResponse.from(house, farm == null ? null : farm.getCode(),
					farm == null ? null : farm.getName());
		}));
	}

	@Transactional
	public HouseResponse createHouse(CreateHouseRequest request) {
		FarmEntity farm = findFarmOrThrow(request.farmId().trim());
		String normalizedCode = request.code().trim().toUpperCase(Locale.ROOT);
		if (this.houseRepository.existsByFarmIdAndCodeIgnoreCase(farm.getId(), normalizedCode)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "House code already exists in this farm");
		}
		HouseEntity house = new HouseEntity(UuidV7Generator.generate(), farm.getId(), normalizedCode,
				request.name().trim(), request.capacity(), request.areaSqm(), request.lengthM(), request.widthM(),
				request.heightM(), request.orientation(), request.status());
		this.houseRepository.save(house);
		log.info("Created house {} ({}) in farm {}", house.getId(), house.getCode(), farm.getId());
		return HouseResponse.from(house, farm.getCode(), farm.getName());
	}

	@Transactional(readOnly = true)
	public HouseResponse getHouse(String houseId) {
		this.houseAccessService.requireHouseAccess(houseId);
		HouseEntity house = findHouseOrThrow(houseId);
		FarmEntity farm = findFarmOrThrow(house.getFarmId());
		return HouseResponse.from(house, farm.getCode(), farm.getName());
	}

	@Transactional
	public HouseResponse updateHouse(String houseId, UpdateHouseRequest request) {
		HouseEntity house = findHouseOrThrow(houseId);
		FarmEntity farm = findFarmOrThrow(house.getFarmId());
		house.updateDetails(request.name() == null ? null : request.name().trim(), request.capacity(),
				request.areaSqm(), request.lengthM(), request.widthM(), request.heightM(), request.orientation(),
				request.status());
		this.houseRepository.save(house);
		log.info("Updated house {}", house.getId());
		return HouseResponse.from(house, farm.getCode(), farm.getName());
	}

	@Transactional(readOnly = true)
	public HouseOverviewResponse getHouseOverview(String houseId) {
		HouseResponse house = getHouse(houseId);
		long deviceCount = this.houseDeviceRepository.countByIdHouseId(houseId);
		Long flockCount = this.jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM flocks WHERE house_id = ? AND status = 'ACTIVE'", Long.class, houseId);
		Long openAlertCount = this.jdbcTemplate
			.queryForObject("SELECT COUNT(*) FROM alerts WHERE house_id = ? AND status = 'OPEN'", Long.class, houseId);
		LatestSensorProvider sensorProvider = this.latestSensorProvider.getIfAvailable();
		List<Object> latestSensors = sensorProvider == null ? List.of()
				: List.copyOf(sensorProvider.findLatestSensorsForHouse(houseId));
		ActiveFlockProvider flockProvider = this.activeFlockProvider.getIfAvailable();
		Object activeFlock = flockProvider == null ? null : flockProvider.findActiveFlockForHouse(houseId).orElse(null);
		return new HouseOverviewResponse(house, deviceCount, flockCount == null ? 0L : flockCount,
				openAlertCount == null ? 0L : openAlertCount, latestSensors, activeFlock);
	}

	@Transactional(readOnly = true)
	public List<HouseThresholdResponse> listThresholds(String houseId) {
		this.houseAccessService.requireHouseAccess(houseId);
		requireHouseExists(houseId);
		return this.houseThresholdRepository.findByHouseIdOrderByMetricAsc(houseId)
			.stream()
			.map(HouseThresholdResponse::from)
			.toList();
	}

	@Transactional
	public List<HouseThresholdResponse> upsertThresholds(String houseId, List<UpsertHouseThresholdRequest> requests) {
		requireHouseExists(houseId);
		for (UpsertHouseThresholdRequest req : requests) {
			validateThresholdOrdering(req);
			Optional<HouseThresholdEntity> existing = this.houseThresholdRepository.findByHouseIdAndMetric(houseId,
					req.metric());
			if (existing.isPresent()) {
				HouseThresholdEntity entity = existing.get();
				entity.updateBounds(req.minNormal(), req.maxNormal(), req.minAttention(), req.maxAttention(),
						req.minCritical(), req.maxCritical(), req.unit().trim());
				this.houseThresholdRepository.save(entity);
			}
			else {
				HouseThresholdEntity created = new HouseThresholdEntity(UuidV7Generator.generate(), houseId,
						req.metric(), req.minNormal(), req.maxNormal(), req.minAttention(), req.maxAttention(),
						req.minCritical(), req.maxCritical(), req.unit().trim());
				this.houseThresholdRepository.save(created);
			}
		}
		return listThresholds(houseId);
	}

	@Override
	@Transactional(readOnly = true)
	public void requireHouseExists(String houseId) {
		if (!this.houseRepository.existsById(houseId)) {
			throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "House not found: " + houseId);
		}
	}

	@Override
	@Transactional(readOnly = true)
	public HouseSummary getHouseSummary(String houseId) {
		HouseEntity house = findHouseOrThrow(houseId);
		return new HouseSummary(house.getId(), house.getCode(), house.getName(), house.getCapacity(),
				house.getStatus());
	}

	@Override
	@Transactional(readOnly = true)
	public List<HouseThresholdSnapshot> getHouseThresholds(String houseId) {
		return this.houseThresholdRepository.findByHouseIdOrderByMetricAsc(houseId)
			.stream()
			.map(t -> new HouseThresholdSnapshot(t.getMetric().name(), t.getMinNormal(), t.getMaxNormal(),
					t.getMinAttention(), t.getMaxAttention(), t.getMinCritical(), t.getMaxCritical(), t.getUnit()))
			.toList();
	}

	@Override
	@Transactional(readOnly = true)
	public Optional<String> resolveHouseId(String houseIdOrCode) {
		if (houseIdOrCode == null || houseIdOrCode.isBlank()) {
			return Optional.empty();
		}
		String trimmed = houseIdOrCode.trim();
		if (this.houseRepository.existsById(trimmed)) {
			return Optional.of(trimmed);
		}
		return this.houseRepository.findFirstByCodeIgnoreCase(trimmed).map(HouseEntity::getId);
	}

	@Override
	@Transactional(readOnly = true)
	public void requireHousesExist(Collection<String> houseIds) {
		if (houseIds == null || houseIds.isEmpty()) {
			return;
		}
		Set<String> uniqueIds = houseIds.stream().collect(Collectors.toSet());
		long foundCount = this.houseRepository.findAllById(uniqueIds).size();
		if (foundCount != uniqueIds.size()) {
			throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "One or more houses do not exist");
		}
	}

	@Override
	@Transactional
	public void assignDeviceToHouse(String houseId, String deviceId, String zoneId) {
		requireHouseExists(houseId);
		this.houseDeviceRepository.deleteByIdDeviceId(deviceId);
		this.houseDeviceRepository.flush();
		this.houseDeviceRepository
			.save(new HouseDeviceEntity(houseId, deviceId, zoneId == null ? null : zoneId.trim()));
	}

	@Override
	@Transactional(readOnly = true)
	public List<String> listDeviceIdsByHouseId(String houseId) {
		return this.houseDeviceRepository.findByIdHouseId(houseId)
			.stream()
			.map(link -> link.getId().getDeviceId())
			.toList();
	}

	@Override
	@Transactional(readOnly = true)
	public List<String> listDeviceIdsByHouseIds(Collection<String> houseIds) {
		if (houseIds == null || houseIds.isEmpty()) {
			return List.of();
		}
		return this.houseDeviceRepository.findByIdHouseIdIn(houseIds)
			.stream()
			.map(link -> link.getId().getDeviceId())
			.distinct()
			.toList();
	}

	@Override
	@Transactional(readOnly = true)
	public Optional<HouseDeviceLink> findHouseLinkByDeviceId(String deviceId) {
		return this.houseDeviceRepository.findFirstByIdDeviceId(deviceId)
			.map(link -> new HouseDeviceLink(link.getId().getHouseId(), link.getZoneId()));
	}

	@Override
	@Transactional(readOnly = true)
	public Map<String, HouseDeviceLink> findHouseLinksByDeviceIds(Collection<String> deviceIds) {
		if (deviceIds == null || deviceIds.isEmpty()) {
			return Map.of();
		}
		return this.houseDeviceRepository.findByIdDeviceIdIn(deviceIds)
			.stream()
			.collect(Collectors.toMap(link -> link.getId().getDeviceId(),
					link -> new HouseDeviceLink(link.getId().getHouseId(), link.getZoneId()),
					(first, second) -> first));
	}

	private FarmEntity findFarmOrThrow(String farmId) {
		return this.farmRepository.findById(farmId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Farm not found"));
	}

	private HouseEntity findHouseOrThrow(String houseId) {
		return this.houseRepository.findById(houseId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "House not found"));
	}

	private void validateThresholdOrdering(UpsertHouseThresholdRequest req) {
		if (req.minNormal() != null && req.maxNormal() != null && req.minNormal().compareTo(req.maxNormal()) > 0) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"minNormal must be less than or equal to maxNormal for " + req.metric());
		}
		if (req.minCritical() != null && req.maxCritical() != null
				&& req.minCritical().compareTo(req.maxCritical()) > 0) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"minCritical must be less than or equal to maxCritical for " + req.metric());
		}
	}

}
