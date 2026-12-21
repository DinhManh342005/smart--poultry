package com.example.poultry.care.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import com.example.poultry.care.domain.CareRecordEntity;
import com.example.poultry.care.domain.CareScheduleEntity;
import com.example.poultry.care.domain.CareScheduleStatus;
import com.example.poultry.care.domain.CareSourceType;
import com.example.poultry.care.domain.FeedRecordEntity;
import com.example.poultry.care.domain.FeedTypeEntity;
import com.example.poultry.care.domain.VaccinationEntity;
import com.example.poultry.care.domain.WaterRecordEntity;
import com.example.poultry.care.dto.request.CreateCareRecordRequest;
import com.example.poultry.care.dto.request.CreateCareScheduleRequest;
import com.example.poultry.care.dto.request.CreateFeedRecordRequest;
import com.example.poultry.care.dto.request.CreateFeedTypeRequest;
import com.example.poultry.care.dto.request.CreateVaccinationRequest;
import com.example.poultry.care.dto.request.CreateWaterRecordRequest;
import com.example.poultry.care.dto.response.CareRecordResponse;
import com.example.poultry.care.dto.response.CareScheduleResponse;
import com.example.poultry.care.dto.response.FeedRecordResponse;
import com.example.poultry.care.dto.response.FeedTypeResponse;
import com.example.poultry.care.dto.response.VaccinationResponse;
import com.example.poultry.care.dto.response.WaterRecordResponse;
import com.example.poultry.care.repository.CareRecordRepository;
import com.example.poultry.care.repository.CareScheduleRepository;
import com.example.poultry.care.repository.FeedRecordRepository;
import com.example.poultry.care.repository.FeedTypeRepository;
import com.example.poultry.care.repository.VaccinationRepository;
import com.example.poultry.care.repository.WaterRecordRepository;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.flock.domain.FlockStatus;
import com.example.poultry.flock.service.FlockCatalogService;
import com.example.poultry.flock.service.FlockCatalogService.FlockSummary;
import com.example.poultry.identity.service.IdentityService;
import com.example.poultry.simulation.service.SimulationClockService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CareService {

	private static final Logger log = LoggerFactory.getLogger(CareService.class);

	private final FeedTypeRepository feedTypeRepository;

	private final FeedRecordRepository feedRecordRepository;

	private final WaterRecordRepository waterRecordRepository;

	private final CareScheduleRepository careScheduleRepository;

	private final CareRecordRepository careRecordRepository;

	private final VaccinationRepository vaccinationRepository;

	private final FlockCatalogService flockCatalogService;

	private final IdentityService identityService;

	private final HouseAccessService houseAccessService;

	private final SimulationClockService simulationClockService;

	public CareService(FeedTypeRepository feedTypeRepository, FeedRecordRepository feedRecordRepository,
			WaterRecordRepository waterRecordRepository, CareScheduleRepository careScheduleRepository,
			CareRecordRepository careRecordRepository, VaccinationRepository vaccinationRepository,
			FlockCatalogService flockCatalogService, IdentityService identityService,
			HouseAccessService houseAccessService, SimulationClockService simulationClockService) {
		this.feedTypeRepository = feedTypeRepository;
		this.feedRecordRepository = feedRecordRepository;
		this.waterRecordRepository = waterRecordRepository;
		this.careScheduleRepository = careScheduleRepository;
		this.careRecordRepository = careRecordRepository;
		this.vaccinationRepository = vaccinationRepository;
		this.flockCatalogService = flockCatalogService;
		this.identityService = identityService;
		this.houseAccessService = houseAccessService;
		this.simulationClockService = simulationClockService;
	}

	@Transactional(readOnly = true)
	public List<FeedTypeResponse> listFeedTypes(boolean activeOnly) {
		List<FeedTypeEntity> list = activeOnly ? this.feedTypeRepository.findByActiveTrueOrderByNameAsc()
				: this.feedTypeRepository.findAllByOrderByNameAsc();
		return list.stream().map(FeedTypeResponse::from).toList();
	}

	@Transactional
	public FeedTypeResponse createFeedType(CreateFeedTypeRequest request) {
		String normalizedCode = (request.code() != null && !request.code().isBlank())
				? request.code().trim().toUpperCase(Locale.ROOT) : deriveCodeFromName(request.name());
		if (this.feedTypeRepository.existsByCodeIgnoreCase(normalizedCode)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
					"Feed type code already exists: " + normalizedCode);
		}
		FeedTypeEntity entity = new FeedTypeEntity(UuidV7Generator.generate(), normalizedCode, request.name().trim(),
				request.description(), request.unit(), request.proteinPercent(), request.energyKcalKg(),
				request.stage(), request.active());
		this.feedTypeRepository.save(entity);
		log.info("Created feed type {} ({})", entity.getId(), entity.getCode());
		return FeedTypeResponse.from(entity);
	}

	@Transactional
	public FeedRecordResponse addFeedRecord(String flockId, CreateFeedRecordRequest request) {
		FlockSummary flock = requireModifiableFlock(flockId);
		String feedTypeId = null;
		String feedTypeName = null;
		if (request.feedTypeId() != null && !request.feedTypeId().isBlank()) {
			FeedTypeEntity feedType = this.feedTypeRepository.findById(request.feedTypeId().trim())
				.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Feed type not found"));
			feedTypeId = feedType.getId();
			feedTypeName = feedType.getName();
		}

		String actorId = SecurityUtils.requireCurrentUser().userId();
		CareSourceType effectiveSource = resolveSourceType(request.sourceType());
		FeedRecordEntity entity = new FeedRecordEntity(UuidV7Generator.generate(), flock.id(), feedTypeId,
				request.recordDate(), request.amount(), request.unit(), effectiveSource, request.notes(), actorId);
		this.feedRecordRepository.save(entity);
		return FeedRecordResponse.from(entity, feedTypeName);
	}

	@Transactional(readOnly = true)
	public List<FeedRecordResponse> listFeedRecords(String flockId, LocalDate from, LocalDate to) {
		requireAccessibleFlock(flockId);
		validateDateRange(from, to);
		List<FeedRecordEntity> records = (from != null && to != null) ? this.feedRecordRepository
			.findByFlockIdAndRecordDateBetweenOrderByRecordDateDescCreatedAtDesc(flockId, from, to)
				: this.feedRecordRepository.findByFlockIdOrderByRecordDateDescCreatedAtDesc(flockId);

		Set<String> feedTypeIds = records.stream()
			.map(FeedRecordEntity::getFeedTypeId)
			.filter(Objects::nonNull)
			.collect(Collectors.toSet());
		Map<String, String> feedNamesById = feedTypeIds.isEmpty() ? Map.of()
				: this.feedTypeRepository.findAllById(feedTypeIds)
					.stream()
					.collect(Collectors.toMap(FeedTypeEntity::getId, FeedTypeEntity::getName));

		return records.stream()
			.map(r -> FeedRecordResponse.from(r,
					r.getFeedTypeId() == null ? null : feedNamesById.get(r.getFeedTypeId())))
			.toList();
	}

	@Transactional
	public WaterRecordResponse addWaterRecord(String flockId, CreateWaterRecordRequest request) {
		FlockSummary flock = requireModifiableFlock(flockId);
		String actorId = SecurityUtils.requireCurrentUser().userId();
		CareSourceType effectiveSource = resolveSourceType(request.sourceType());
		WaterRecordEntity entity = new WaterRecordEntity(UuidV7Generator.generate(), flock.id(), request.recordDate(),
				request.amount(), request.unit(), effectiveSource, request.notes(), actorId);
		this.waterRecordRepository.save(entity);
		return WaterRecordResponse.from(entity);
	}

	@Transactional(readOnly = true)
	public List<WaterRecordResponse> listWaterRecords(String flockId, LocalDate from, LocalDate to) {
		requireAccessibleFlock(flockId);
		validateDateRange(from, to);
		List<WaterRecordEntity> records = (from != null && to != null)
				? this.waterRecordRepository
					.findByFlockIdAndRecordDateBetweenOrderByRecordDateDescCreatedAtDesc(flockId, from, to)
				: this.waterRecordRepository.findByFlockIdOrderByRecordDateDescCreatedAtDesc(flockId);
		return records.stream().map(WaterRecordResponse::from).toList();
	}

	@Transactional
	public CareScheduleResponse createCareSchedule(String flockId, CreateCareScheduleRequest request) {
		FlockSummary flock = requireModifiableFlock(flockId);
		String assigneeId = null;
		if (request.assignee() != null && !request.assignee().isBlank()) {
			assigneeId = request.assignee().trim();
			this.identityService.requireUserExists(assigneeId);
		}
		CareSourceType effectiveSource = resolveSourceType(request.sourceType());
		CareScheduleEntity entity = new CareScheduleEntity(UuidV7Generator.generate(), flock.id(),
				request.title().trim(), request.type(), request.scheduledAt(), request.frequency(), assigneeId,
				request.description(), effectiveSource);
		this.careScheduleRepository.save(entity);
		log.info("Created care schedule {} ({}) for flock {}", entity.getId(), entity.getCareType(), flock.id());
		return CareScheduleResponse.from(entity);
	}

	@Transactional(readOnly = true)
	public List<CareScheduleResponse> listCareSchedules(String flockId, CareScheduleStatus status) {
		requireAccessibleFlock(flockId);
		List<CareScheduleEntity> schedules = status == null
				? this.careScheduleRepository.findByFlockIdOrderByScheduledAtAsc(flockId)
				: this.careScheduleRepository.findByFlockIdAndStatusOrderByScheduledAtAsc(flockId, status);
		return schedules.stream().map(CareScheduleResponse::from).toList();
	}

	@Transactional
	public CareRecordResponse completeCareSchedule(String scheduleId, CreateCareRecordRequest request) {
		CareScheduleEntity schedule = this.careScheduleRepository.findById(scheduleId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Care schedule not found"));
		requireAccessibleFlock(schedule.getFlockId());
		if (schedule.getStatus() == CareScheduleStatus.COMPLETED) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "Care schedule is already completed");
		}

		schedule.applyCompletionOutcome(request.result());
		this.careScheduleRepository.save(schedule);

		String actorId = SecurityUtils.requireCurrentUser().userId();
		CareRecordEntity record = new CareRecordEntity(UuidV7Generator.generate(), schedule.getId(),
				schedule.getFlockId(), request.completedAt(), request.result(), request.note(), actorId);
		this.careRecordRepository.save(record);
		log.info("Recorded care completion {} for schedule {} (result={})", record.getId(), schedule.getId(),
				record.getResult());
		return CareRecordResponse.from(record);
	}

	@Transactional(readOnly = true)
	public List<CareRecordResponse> listCareRecords(String flockId) {
		requireAccessibleFlock(flockId);
		return this.careRecordRepository.findByFlockIdOrderByCompletedAtDesc(flockId)
			.stream()
			.map(CareRecordResponse::from)
			.toList();
	}

	@Transactional
	public VaccinationResponse addVaccination(String flockId, CreateVaccinationRequest request) {
		FlockSummary flock = requireModifiableFlock(flockId);
		String actorId = SecurityUtils.requireCurrentUser().userId();
		CareSourceType effectiveSource = resolveSourceType(request.sourceType());
		VaccinationEntity entity = new VaccinationEntity(UuidV7Generator.generate(), flock.id(),
				request.vaccineName().trim(), request.vaccineType(), trimOrNull(request.manufacturer()),
				trimOrNull(request.batchNumber()), request.administeredAt(), trimOrNull(request.dosage()),
				request.route(), actorId, request.notes(), effectiveSource);
		this.vaccinationRepository.save(entity);
		log.info("Recorded vaccination {} ({}) for flock {}", entity.getId(), entity.getVaccineName(), flock.id());
		return VaccinationResponse.from(entity);
	}

	@Transactional(readOnly = true)
	public List<VaccinationResponse> listVaccinations(String flockId) {
		requireAccessibleFlock(flockId);
		return this.vaccinationRepository.findByFlockIdOrderByAdministeredAtDesc(flockId)
			.stream()
			.map(VaccinationResponse::from)
			.toList();
	}

	private FlockSummary requireAccessibleFlock(String flockId) {
		FlockSummary flock = this.flockCatalogService.getFlockSummary(flockId);
		this.houseAccessService.requireHouseAccess(flock.houseId());
		return flock;
	}

	private FlockSummary requireModifiableFlock(String flockId) {
		FlockSummary flock = requireAccessibleFlock(flockId);
		if (flock.status() == FlockStatus.COMPLETED) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Cannot add care records to a completed flock");
		}
		return flock;
	}

	private void validateDateRange(LocalDate from, LocalDate to) {
		if (from != null && to != null && from.isAfter(to)) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "'from' date must not be after 'to' date");
		}
	}

	private String deriveCodeFromName(String name) {
		String slug = name.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", "_").replaceAll("^_+|_+$", "");
		if (slug.isEmpty()) {
			slug = "FEED_" + UuidV7Generator.generate().substring(0, 8).toUpperCase(Locale.ROOT);
		}
		return slug.length() > 50 ? slug.substring(0, 50) : slug;
	}

	private CareSourceType resolveSourceType(CareSourceType requested) {
		return this.simulationClockService.isSimulated() ? CareSourceType.SIMULATED : requested;
	}

	private String trimOrNull(String value) {
		return (value == null || value.isBlank()) ? null : value.trim();
	}

}
