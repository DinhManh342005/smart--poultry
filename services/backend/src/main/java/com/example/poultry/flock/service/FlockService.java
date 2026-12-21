package com.example.poultry.flock.service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.domain.HouseStatus;
import com.example.poultry.farm.service.ActiveFlockProvider;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.farm.service.HouseCatalogService.HouseSummary;
import com.example.poultry.flock.domain.FlockDailyRecordEntity;
import com.example.poultry.flock.domain.FlockEntity;
import com.example.poultry.flock.domain.FlockEventEntity;
import com.example.poultry.flock.domain.FlockSourceType;
import com.example.poultry.flock.domain.FlockStatus;
import com.example.poultry.flock.dto.request.CreateFlockDailyRecordRequest;
import com.example.poultry.flock.dto.request.CreateFlockEventRequest;
import com.example.poultry.flock.dto.request.CreateFlockRequest;
import com.example.poultry.flock.dto.request.UpdateFlockRequest;
import com.example.poultry.flock.dto.response.FlockDailyRecordResponse;
import com.example.poultry.flock.dto.response.FlockEventResponse;
import com.example.poultry.flock.dto.response.FlockResponse;
import com.example.poultry.flock.repository.FlockDailyRecordRepository;
import com.example.poultry.flock.repository.FlockEventRepository;
import com.example.poultry.flock.repository.FlockRepository;
import com.example.poultry.simulation.service.SimulationClockService;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FlockService implements FlockCatalogService, ActiveFlockProvider {

	private static final Logger log = LoggerFactory.getLogger(FlockService.class);

	private final FlockRepository flockRepository;

	private final FlockDailyRecordRepository dailyRecordRepository;

	private final FlockEventRepository eventRepository;

	private final HouseCatalogService houseCatalogService;

	private final HouseAccessService houseAccessService;

	private final SimulationClockService simulationClockService;

	public FlockService(FlockRepository flockRepository, FlockDailyRecordRepository dailyRecordRepository,
			FlockEventRepository eventRepository, HouseCatalogService houseCatalogService,
			HouseAccessService houseAccessService, SimulationClockService simulationClockService) {
		this.flockRepository = flockRepository;
		this.dailyRecordRepository = dailyRecordRepository;
		this.eventRepository = eventRepository;
		this.houseCatalogService = houseCatalogService;
		this.houseAccessService = houseAccessService;
		this.simulationClockService = simulationClockService;
	}

	@Transactional(readOnly = true)
	public PageResponse<FlockResponse> listFlocks(String houseId, FlockStatus status, String breedType,
			Pageable pageable) {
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
		Specification<FlockEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (scopedHouseIds != null) {
				predicates.add(root.get("houseId").in(scopedHouseIds));
			}
			if (houseId != null && !houseId.isBlank()) {
				predicates.add(cb.equal(root.get("houseId"), houseId.trim()));
			}
			if (status != null) {
				predicates.add(cb.equal(root.get("status"), status));
			}
			if (breedType != null && !breedType.isBlank()) {
				predicates.add(cb.like(cb.lower(root.get("breedType")),
						"%" + breedType.trim().toLowerCase(Locale.ROOT) + "%"));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};
		return PageResponse.from(this.flockRepository.findAll(spec, pageable).map(this::toFlockResponse));
	}

	@Transactional
	public FlockResponse createFlock(CreateFlockRequest request) {
		HouseSummary house = this.houseCatalogService.getHouseSummary(request.houseId().trim());
		if (house.status() != HouseStatus.ACTIVE) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Cannot place an active flock in an inactive house");
		}
		if (request.initialCount() > house.capacity()) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Initial flock count exceeds house capacity (" + house.capacity() + ")");
		}
		String normalizedCode = request.code().trim().toUpperCase(Locale.ROOT);
		if (this.flockRepository.existsByHouseIdAndCodeIgnoreCase(house.id(), normalizedCode)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "Flock code already exists in this house");
		}
		if (this.flockRepository.existsByHouseIdAndStatus(house.id(), FlockStatus.ACTIVE)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "House already has an active flock");
		}

		String normalizedBreed = (request.breedType() == null || request.breedType().isBlank()) ? null
				: request.breedType().trim();
		FlockSourceType effectiveSource = this.simulationClockService.isSimulated() ? FlockSourceType.SIMULATED
				: request.sourceType();
		FlockEntity entity = new FlockEntity(UuidV7Generator.generate(), house.id(), normalizedCode, normalizedBreed,
				request.startDate(), request.initialCount(), effectiveSource, request.notes());
		this.flockRepository.save(entity);
		log.info("Created flock {} ({}) in house {}", entity.getId(), entity.getCode(), house.id());
		return toFlockResponse(entity);
	}

	@Transactional(readOnly = true)
	public FlockResponse getFlock(String flockId) {
		FlockEntity flock = findFlockOrThrow(flockId);
		this.houseAccessService.requireHouseAccess(flock.getHouseId());
		return toFlockResponse(flock);
	}

	@Transactional
	public FlockResponse updateFlock(String flockId, UpdateFlockRequest request) {
		FlockEntity flock = findFlockOrThrow(flockId);
		if (flock.isCompleted()) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "Cannot update a completed flock");
		}
		if (request.status() == FlockStatus.ACTIVE && flock.getStatus() != FlockStatus.ACTIVE
				&& this.flockRepository.existsByHouseIdAndStatus(flock.getHouseId(), FlockStatus.ACTIVE)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "House already has an active flock");
		}
		String normalizedBreed = request.breedType() == null ? null : request.breedType().trim();
		flock.updateDetails(normalizedBreed, request.status(), request.notes());
		this.flockRepository.save(flock);
		log.info("Updated flock {}", flock.getId());
		return toFlockResponse(flock);
	}

	@Transactional
	public FlockResponse completeFlock(String flockId) {
		FlockEntity flock = findFlockOrThrow(flockId);
		if (flock.isCompleted()) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "Flock is already completed");
		}
		flock.complete(Instant.now());
		this.flockRepository.save(flock);
		log.info("Completed flock {}", flock.getId());
		return toFlockResponse(flock);
	}

	@Transactional
	public FlockDailyRecordResponse addDailyRecord(String flockId, CreateFlockDailyRecordRequest request) {
		FlockEntity flock = findFlockOrThrow(flockId);
		this.houseAccessService.requireHouseAccess(flock.getHouseId());
		if (flock.isCompleted()) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Cannot add daily record to a completed flock");
		}
		if (request.recordDate().isBefore(flock.getStartDate())) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"recordDate cannot be earlier than flock startDate");
		}
		if (this.dailyRecordRepository.existsByFlockIdAndRecordDate(flock.getId(), request.recordDate())) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
					"Daily record already exists for this flock on " + request.recordDate());
		}

		int mortalityCount = request.mortalityCount() == null ? 0 : request.mortalityCount();
		int cullCount = request.cullCount() == null ? 0 : request.cullCount();
		int snapshotCount = request.currentCount() != null ? request.currentCount()
				: (flock.getCurrentCount() - mortalityCount - cullCount);
		if (snapshotCount < 0) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "Resulting flock count cannot be negative");
		}

		int ageInDays = flock.calculateAgeInDays(request.recordDate());
		FlockSourceType effectiveSource = this.simulationClockService.isSimulated() ? FlockSourceType.SIMULATED
				: request.sourceType();
		FlockDailyRecordEntity record = new FlockDailyRecordEntity(UuidV7Generator.generate(), flock.getId(),
				request.recordDate(), ageInDays, snapshotCount, request.averageWeight(), request.feedAmount(),
				request.waterAmount(), mortalityCount, cullCount, effectiveSource, request.notes());
		this.dailyRecordRepository.save(record);
		return FlockDailyRecordResponse.from(record);
	}

	@Transactional(readOnly = true)
	public List<FlockDailyRecordResponse> listDailyRecords(String flockId, LocalDate from, LocalDate to) {
		FlockEntity flock = findFlockOrThrow(flockId);
		this.houseAccessService.requireHouseAccess(flock.getHouseId());
		if (from != null && to != null && from.isAfter(to)) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "'from' date must not be after 'to' date");
		}
		List<FlockDailyRecordEntity> entities;
		if (from != null && to != null) {
			entities = this.dailyRecordRepository.findByFlockIdAndRecordDateBetweenOrderByRecordDateAsc(flockId, from,
					to);
		}
		else if (from != null) {
			entities = this.dailyRecordRepository
				.findByFlockIdAndRecordDateGreaterThanEqualOrderByRecordDateAsc(flockId, from);
		}
		else if (to != null) {
			entities = this.dailyRecordRepository.findByFlockIdAndRecordDateLessThanEqualOrderByRecordDateAsc(flockId,
					to);
		}
		else {
			entities = this.dailyRecordRepository.findByFlockIdOrderByRecordDateAsc(flockId);
		}
		return entities.stream().map(FlockDailyRecordResponse::from).toList();
	}

	@Transactional
	public FlockEventResponse addFlockEvent(String flockId, CreateFlockEventRequest request) {
		FlockEntity flock = findFlockOrThrow(flockId);
		this.houseAccessService.requireHouseAccess(flock.getHouseId());
		if (flock.isCompleted()) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "Cannot add event to a completed flock");
		}

		if (request.eventType().reducesCount()) {
			if (request.quantity() < 1) {
				throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"Quantity must be at least 1 for " + request.eventType());
			}
			int nextCount = flock.getCurrentCount() - request.quantity();
			if (nextCount < 0) {
				throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"Event quantity exceeds current flock count (" + flock.getCurrentCount() + ")");
			}
			flock.updateCurrentCount(nextCount);
			this.flockRepository.save(flock);
		}
		else if (request.eventType().increasesCount()) {
			if (request.quantity() < 1) {
				throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"Quantity must be at least 1 for ADDITION");
			}
			HouseSummary house = this.houseCatalogService.getHouseSummary(flock.getHouseId());
			int nextCount = flock.getCurrentCount() + request.quantity();
			if (nextCount > house.capacity()) {
				throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
						"Resulting flock count exceeds house capacity (" + house.capacity() + ")");
			}
			flock.updateCurrentCount(nextCount);
			this.flockRepository.save(flock);
		}

		String actorId = SecurityUtils.requireCurrentUser().userId();
		FlockSourceType effectiveSource = this.simulationClockService.isSimulated() ? FlockSourceType.SIMULATED
				: request.sourceType();
		FlockEventEntity event = new FlockEventEntity(UuidV7Generator.generate(), flock.getId(), request.eventType(),
				request.quantity(), request.occurredAt(), request.reason(), effectiveSource, actorId);
		this.eventRepository.save(event);
		log.info("Recorded flock event {} ({}, qty={}) for flock {}", event.getId(), event.getEventType(),
				event.getQuantity(), flock.getId());
		return FlockEventResponse.from(event);
	}

	@Transactional(readOnly = true)
	public List<FlockEventResponse> listFlockEvents(String flockId) {
		FlockEntity flock = findFlockOrThrow(flockId);
		this.houseAccessService.requireHouseAccess(flock.getHouseId());
		return this.eventRepository.findByFlockIdOrderByOccurredAtDesc(flockId)
			.stream()
			.map(FlockEventResponse::from)
			.toList();
	}

	@Override
	@Transactional(readOnly = true)
	public void requireFlockExists(String flockId) {
		if (!this.flockRepository.existsById(flockId)) {
			throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Flock not found: " + flockId);
		}
	}

	@Override
	@Transactional(readOnly = true)
	public FlockSummary getFlockSummary(String flockId) {
		FlockEntity flock = findFlockOrThrow(flockId);
		return new FlockSummary(flock.getId(), flock.getHouseId(), flock.getCode(), flock.getStatus());
	}

	@Override
	@Transactional(readOnly = true)
	public Optional<ActiveFlockContext> findActiveFlockContextByHouseId(String houseId) {
		return this.flockRepository.findFirstByHouseIdAndStatusOrderByStartDateDesc(houseId, FlockStatus.ACTIVE)
			.map(entity -> {
				FlockResponse resp = toFlockResponse(entity);
				return new ActiveFlockContext(resp.id(), resp.code(), resp.ageInDays(), resp.developmentStage());
			});
	}

	@Override
	@Transactional(readOnly = true)
	public Optional<FlockResponse> findActiveFlockForHouse(String houseId) {
		return this.flockRepository.findFirstByHouseIdAndStatusOrderByStartDateDesc(houseId, FlockStatus.ACTIVE)
			.map(this::toFlockResponse);
	}

	private FlockEntity findFlockOrThrow(String flockId) {
		return this.flockRepository.findById(flockId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Flock not found"));
	}

	private FlockResponse toFlockResponse(FlockEntity entity) {
		LocalDate referenceDate = (entity.isCompleted() && entity.getCompletedAt() != null)
				? entity.getCompletedAt().atZone(ZoneOffset.UTC).toLocalDate()
				: this.simulationClockService.currentBusinessDate();
		return FlockResponse.from(entity, referenceDate);
	}

}
