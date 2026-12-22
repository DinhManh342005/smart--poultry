package com.example.poultry.iot.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.farm.service.HouseCatalogService.HouseDeviceLink;
import com.example.poultry.iot.domain.DeviceEntity;
import com.example.poultry.iot.domain.DeviceStatus;
import com.example.poultry.iot.domain.DeviceType;
import com.example.poultry.iot.dto.request.CreateDeviceRequest;
import com.example.poultry.iot.dto.request.UpdateDeviceRequest;
import com.example.poultry.iot.dto.response.DeviceResponse;
import com.example.poultry.iot.repository.DeviceRepository;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeviceService {

	private static final Logger log = LoggerFactory.getLogger(DeviceService.class);

	private final DeviceRepository deviceRepository;

	private final HouseCatalogService houseCatalogService;

	private final HouseAccessService houseAccessService;

	public DeviceService(DeviceRepository deviceRepository, HouseCatalogService houseCatalogService,
			HouseAccessService houseAccessService) {
		this.deviceRepository = deviceRepository;
		this.houseCatalogService = houseCatalogService;
		this.houseAccessService = houseAccessService;
	}

	@Transactional(readOnly = true)
	public PageResponse<DeviceResponse> listDevices(String houseId, DeviceStatus status, Pageable pageable) {
		final List<String> houseDeviceIds;
		if (houseId != null && !houseId.isBlank()) {
			String normalizedHouseId = houseId.trim();
			this.houseAccessService.requireHouseAccess(normalizedHouseId);
			houseDeviceIds = this.houseCatalogService.listDeviceIdsByHouseId(normalizedHouseId);
			if (houseDeviceIds.isEmpty()) {
				return new PageResponse<>(List.of(), 0L, 0, pageable.getPageNumber(), pageable.getPageSize());
			}
		}
		else if (this.houseAccessService.isHouseScopedUser()) {
			Set<String> assignedHouseIds = this.houseAccessService.getAssignedHouseIds();
			if (assignedHouseIds.isEmpty()) {
				return new PageResponse<>(List.of(), 0L, 0, pageable.getPageNumber(), pageable.getPageSize());
			}
			houseDeviceIds = this.houseCatalogService.listDeviceIdsByHouseIds(assignedHouseIds);
			if (houseDeviceIds.isEmpty()) {
				return new PageResponse<>(List.of(), 0L, 0, pageable.getPageNumber(), pageable.getPageSize());
			}
		}
		else {
			houseDeviceIds = null;
		}

		Specification<DeviceEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (houseDeviceIds != null) {
				predicates.add(root.get("id").in(houseDeviceIds));
			}
			if (status != null) {
				predicates.add(cb.equal(root.get("status"), status));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};

		Page<DeviceEntity> page = this.deviceRepository.findAll(spec, pageable);
		List<String> deviceIds = page.getContent().stream().map(DeviceEntity::getId).toList();
		Map<String, HouseDeviceLink> links = this.houseCatalogService.findHouseLinksByDeviceIds(deviceIds);
		return PageResponse.from(page.map(device -> DeviceResponse.from(device, links.get(device.getId()))));
	}

	@Transactional
	public DeviceResponse registerDevice(CreateDeviceRequest request) {
		String normalizedHouseId = request.houseId().trim();
		this.houseCatalogService.requireHouseExists(normalizedHouseId);

		String normalizedCode = request.deviceCode().trim().toUpperCase(Locale.ROOT);
		if (this.deviceRepository.existsByDeviceCodeIgnoreCase(normalizedCode)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "Device code already exists");
		}

		DeviceEntity device = new DeviceEntity(UuidV7Generator.generate(), normalizedCode, request.deviceType(),
				request.protocol(), request.firmwareVersion(), request.configuration());
		this.deviceRepository.save(device);
		this.houseCatalogService.assignDeviceToHouse(normalizedHouseId, device.getId(), request.zoneId());

		log.info("Registered device {} ({}) in house {}", device.getId(), device.getDeviceCode(), normalizedHouseId);
		return DeviceResponse.from(device,
				new HouseDeviceLink(normalizedHouseId, request.zoneId() == null ? null : request.zoneId().trim()));
	}

	@Transactional(readOnly = true)
	public DeviceResponse getDevice(String deviceId) {
		DeviceEntity device = findDeviceOrThrow(deviceId);
		HouseDeviceLink link = this.houseCatalogService.findHouseLinkByDeviceId(device.getId()).orElse(null);
		this.houseAccessService.requireHouseAccess(link == null ? null : link.houseId());
		return DeviceResponse.from(device, link);
	}

	@Transactional
	public DeviceResponse updateDevice(String deviceId, UpdateDeviceRequest request) {
		DeviceEntity device = findDeviceOrThrow(deviceId);
		device.updateDetails(request.protocol(), request.firmwareVersion(), request.status(), request.configuration());
		this.deviceRepository.save(device);

		if (request.houseId() != null && !request.houseId().isBlank()) {
			this.houseCatalogService.assignDeviceToHouse(request.houseId().trim(), device.getId(), request.zoneId());
		}
		else if (request.zoneId() != null) {
			this.houseCatalogService.findHouseLinkByDeviceId(device.getId())
				.ifPresent(existing -> this.houseCatalogService.assignDeviceToHouse(existing.houseId(), device.getId(),
						request.zoneId()));
		}

		log.info("Updated device {}", device.getId());
		HouseDeviceLink link = this.houseCatalogService.findHouseLinkByDeviceId(device.getId()).orElse(null);
		return DeviceResponse.from(device, link);
	}

	@Transactional(readOnly = true)
	public Optional<DeviceResponse> findControllableDeviceForHouse(String houseId, String preferredDeviceIdOrCode) {
		List<String> houseDeviceIds = this.houseCatalogService.listDeviceIdsByHouseId(houseId);
		if (houseDeviceIds.isEmpty()) {
			return Optional.empty();
		}
		List<DeviceEntity> houseDevices = this.deviceRepository.findAllById(houseDeviceIds);
		Map<String, HouseDeviceLink> links = this.houseCatalogService.findHouseLinksByDeviceIds(houseDeviceIds);

		if (preferredDeviceIdOrCode != null && !preferredDeviceIdOrCode.isBlank()) {
			String pref = preferredDeviceIdOrCode.trim();
			Optional<DeviceEntity> exact = houseDevices.stream()
				.filter(d -> d.getId().equals(pref) || d.getDeviceCode().equalsIgnoreCase(pref))
				.findFirst();
			if (exact.isPresent()) {
				DeviceEntity d = exact.get();
				return Optional.of(DeviceResponse.from(d, links.get(d.getId())));
			}
		}

		return houseDevices.stream()
			.filter(d -> isVentilationType(d.getDeviceType()))
			.sorted(Comparator.comparingInt((DeviceEntity d) -> d.getStatus() == DeviceStatus.ONLINE ? 0 : 1)
				.thenComparingInt(d -> ventilationPriority(d.getDeviceType())))
			.findFirst()
			.map(d -> DeviceResponse.from(d, links.get(d.getId())));
	}

	@Transactional(readOnly = true)
	public Optional<DeviceResponse> findHeaterDeviceForHouse(String houseId, String preferredDeviceIdOrCode) {
		List<String> houseDeviceIds = this.houseCatalogService.listDeviceIdsByHouseId(houseId);
		if (houseDeviceIds.isEmpty()) {
			return Optional.empty();
		}
		List<DeviceEntity> houseDevices = this.deviceRepository.findAllById(houseDeviceIds);
		Map<String, HouseDeviceLink> links = this.houseCatalogService.findHouseLinksByDeviceIds(houseDeviceIds);

		if (preferredDeviceIdOrCode != null && !preferredDeviceIdOrCode.isBlank()) {
			String pref = preferredDeviceIdOrCode.trim();
			Optional<DeviceEntity> exact = houseDevices.stream()
				.filter(d -> d.getDeviceType() == DeviceType.ACTUATOR_HEATER)
				.filter(d -> d.getId().equals(pref) || d.getDeviceCode().equalsIgnoreCase(pref))
				.findFirst();
			if (exact.isPresent()) {
				DeviceEntity d = exact.get();
				return Optional.of(DeviceResponse.from(d, links.get(d.getId())));
			}
		}

		return houseDevices.stream()
			.filter(d -> d.getDeviceType() == DeviceType.ACTUATOR_HEATER)
			.sorted(Comparator.comparingInt((DeviceEntity d) -> d.getStatus() == DeviceStatus.ONLINE ? 0 : 1))
			.findFirst()
			.map(d -> DeviceResponse.from(d, links.get(d.getId())));
	}

	private boolean isVentilationType(DeviceType type) {
		return type == DeviceType.ACTUATOR_FAN || type == DeviceType.ACTUATOR_VENT || type == DeviceType.GATEWAY;
	}

	private int ventilationPriority(DeviceType type) {
		if (type == DeviceType.ACTUATOR_FAN) {
			return 0;
		}
		if (type == DeviceType.ACTUATOR_VENT) {
			return 1;
		}
		return 2;
	}

	private DeviceEntity findDeviceOrThrow(String deviceId) {
		return this.deviceRepository.findById(deviceId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Device not found"));
	}

}
