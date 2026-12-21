package com.example.poultry.reporting.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.example.poultry.aiintegration.dto.response.AnalysisJobResponse;
import com.example.poultry.aiintegration.service.AiIntegrationService;
import com.example.poultry.alert.domain.AlertStatus;
import com.example.poultry.alert.dto.response.AlertResponse;
import com.example.poultry.alert.service.AlertService;
import com.example.poultry.care.dto.response.CareRecordResponse;
import com.example.poultry.care.dto.response.FeedRecordResponse;
import com.example.poultry.care.dto.response.VaccinationResponse;
import com.example.poultry.care.dto.response.WaterRecordResponse;
import com.example.poultry.care.service.CareService;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.control.dto.response.ControlDecisionResponse;
import com.example.poultry.control.service.ControlService;
import com.example.poultry.farm.dto.response.FarmResponse;
import com.example.poultry.farm.dto.response.HouseResponse;
import com.example.poultry.farm.service.FarmService;
import com.example.poultry.flock.domain.FlockEventType;
import com.example.poultry.flock.domain.FlockStatus;
import com.example.poultry.flock.dto.response.FlockDailyRecordResponse;
import com.example.poultry.flock.dto.response.FlockEventResponse;
import com.example.poultry.flock.dto.response.FlockResponse;
import com.example.poultry.flock.service.FlockService;
import com.example.poultry.iot.domain.DeviceStatus;
import com.example.poultry.iot.domain.SensorMetric;
import com.example.poultry.iot.dto.response.DeviceCommandDetailResponse;
import com.example.poultry.iot.dto.response.SensorReadingResponse;
import com.example.poultry.iot.service.DeviceCommandService;
import com.example.poultry.iot.service.DeviceService;
import com.example.poultry.iot.service.TelemetryService;
import com.example.poultry.reporting.dto.response.ControlHistoryReportResponse;
import com.example.poultry.reporting.dto.response.DashboardSummaryResponse;
import com.example.poultry.reporting.dto.response.DashboardSummaryResponse.DashboardCounts;
import com.example.poultry.reporting.dto.response.FlockReportResponse;
import com.example.poultry.reporting.dto.response.FlockReportResponse.FlockReportSummary;
import com.example.poultry.reporting.dto.response.HouseEnvironmentReportResponse;
import com.example.poultry.reporting.dto.response.HouseEnvironmentReportResponse.MetricSeriesSummary;
import com.example.poultry.simulation.service.SimulationClockService;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportingService {

	private static final int ENVIRONMENT_SAMPLE_CAP = 500;

	private final FarmService farmService;

	private final FlockService flockService;

	private final CareService careService;

	private final TelemetryService telemetryService;

	private final DeviceService deviceService;

	private final DeviceCommandService deviceCommandService;

	private final AlertService alertService;

	private final AiIntegrationService aiIntegrationService;

	private final ControlService controlService;

	private final SimulationClockService simulationClockService;

	public ReportingService(FarmService farmService, FlockService flockService, CareService careService,
			TelemetryService telemetryService, DeviceService deviceService, DeviceCommandService deviceCommandService,
			AlertService alertService, AiIntegrationService aiIntegrationService, ControlService controlService,
			SimulationClockService simulationClockService) {
		this.farmService = farmService;
		this.flockService = flockService;
		this.careService = careService;
		this.telemetryService = telemetryService;
		this.deviceService = deviceService;
		this.deviceCommandService = deviceCommandService;
		this.alertService = alertService;
		this.aiIntegrationService = aiIntegrationService;
		this.controlService = controlService;
		this.simulationClockService = simulationClockService;
	}

	@Transactional(readOnly = true)
	public DashboardSummaryResponse getDashboardSummary() {
		PageResponse<FarmResponse> farmsPage = this.farmService.listFarms(null, null,
				PageRequest.of(0, 50, Sort.by(Sort.Direction.DESC, "createdAt")));
		PageResponse<HouseResponse> housesPage = this.farmService.listHouses(null, null,
				PageRequest.of(0, 50, Sort.by(Sort.Direction.DESC, "createdAt")));
		PageResponse<AlertResponse> openAlertsPage = this.alertService.listAlerts(AlertStatus.OPEN, null, null, null,
				null, PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt")));

		long activeFlockCount = this.flockService.listFlocks(null, FlockStatus.ACTIVE, null, PageRequest.of(0, 1))
			.totalElements();
		long onlineDeviceCount = this.deviceService.listDevices(null, DeviceStatus.ONLINE, PageRequest.of(0, 1))
			.totalElements();

		List<SensorReadingResponse> latestSensors = new ArrayList<>();
		for (HouseResponse house : housesPage.content()) {
			latestSensors.addAll(this.telemetryService.findLatestSensorsForHouse(house.id()));
		}

		List<AnalysisJobResponse> latestAi = this.aiIntegrationService.listRecentAnalysisJobs(10);

		DashboardCounts counts = new DashboardCounts(farmsPage.totalElements(), housesPage.totalElements(),
				activeFlockCount, onlineDeviceCount, openAlertsPage.totalElements());

		return new DashboardSummaryResponse(counts, farmsPage.content(), housesPage.content(), openAlertsPage.content(),
				latestSensors, latestAi);
	}

	@Transactional(readOnly = true)
	public FlockReportResponse getFlockReport(String flockId) {
		FlockResponse flock = this.flockService.getFlock(flockId);
		List<FlockDailyRecordResponse> timeline = this.flockService.listDailyRecords(flockId, null, null);
		List<FlockEventResponse> events = this.flockService.listFlockEvents(flockId);
		List<FeedRecordResponse> feedRecords = this.careService.listFeedRecords(flockId, null, null);
		List<WaterRecordResponse> waterRecords = this.careService.listWaterRecords(flockId, null, null);
		List<CareRecordResponse> careRecords = this.careService.listCareRecords(flockId);
		List<VaccinationResponse> vaccinations = this.careService.listVaccinations(flockId);

		BigDecimal totalFeedKg = feedRecords.stream()
			.map(FeedRecordResponse::amount)
			.reduce(BigDecimal.ZERO, BigDecimal::add);
		BigDecimal totalWaterL = waterRecords.stream()
			.map(WaterRecordResponse::amount)
			.reduce(BigDecimal.ZERO, BigDecimal::add);

		int mortalityEvents = events.stream()
			.filter(e -> e.eventType() == FlockEventType.MORTALITY)
			.mapToInt(FlockEventResponse::quantity)
			.sum();
		int culledEvents = events.stream()
			.filter(e -> e.eventType() == FlockEventType.CULLING)
			.mapToInt(FlockEventResponse::quantity)
			.sum();

		BigDecimal survivalRate = flock.initialCount() <= 0 ? BigDecimal.ZERO
				: BigDecimal.valueOf(flock.currentCount())
					.multiply(BigDecimal.valueOf(100))
					.divide(BigDecimal.valueOf(flock.initialCount()), 2, RoundingMode.HALF_UP);

		FlockReportSummary summary = new FlockReportSummary(totalFeedKg, totalWaterL, mortalityEvents, culledEvents,
				survivalRate);
		return new FlockReportResponse(flock, summary, timeline, events, feedRecords, waterRecords, careRecords,
				vaccinations);
	}

	@Transactional(readOnly = true)
	public HouseEnvironmentReportResponse getHouseEnvironmentReport(String houseId, Instant from, Instant to,
			String zoneId) {
		HouseResponse house = this.farmService.getHouse(houseId);
		Instant effectiveTo = to == null ? this.simulationClockService.currentInstant() : to;
		Instant effectiveFrom = from == null ? effectiveTo.minus(Duration.ofHours(24)) : from;
		if (effectiveFrom.isAfter(effectiveTo)) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "'from' timestamp must not be after 'to'");
		}

		PageResponse<SensorReadingResponse> page = this.telemetryService.getHouseSensorHistory(houseId, null, zoneId,
				effectiveFrom, effectiveTo,
				PageRequest.of(0, ENVIRONMENT_SAMPLE_CAP, Sort.by(Sort.Direction.DESC, "measuredAt")));

		Map<SensorMetric, List<SensorReadingResponse>> grouped = new LinkedHashMap<>();
		for (SensorReadingResponse reading : page.content()) {
			grouped.computeIfAbsent(reading.metric(), k -> new ArrayList<>()).add(reading);
		}

		List<MetricSeriesSummary> summaries = new ArrayList<>();
		for (Map.Entry<SensorMetric, List<SensorReadingResponse>> entry : grouped.entrySet()) {
			List<SensorReadingResponse> chronological = new ArrayList<>(entry.getValue());
			Collections.reverse(chronological);

			BigDecimal min = chronological.stream()
				.map(SensorReadingResponse::value)
				.min(Comparator.naturalOrder())
				.orElse(BigDecimal.ZERO);
			BigDecimal max = chronological.stream()
				.map(SensorReadingResponse::value)
				.max(Comparator.naturalOrder())
				.orElse(BigDecimal.ZERO);
			BigDecimal sum = chronological.stream()
				.map(SensorReadingResponse::value)
				.reduce(BigDecimal.ZERO, BigDecimal::add);
			BigDecimal avg = sum.divide(BigDecimal.valueOf(chronological.size()), 2, RoundingMode.HALF_UP);
			BigDecimal latest = chronological.get(chronological.size() - 1).value();
			String unit = chronological.get(chronological.size() - 1).unit();

			summaries.add(new MetricSeriesSummary(entry.getKey(), unit, chronological.size(), min, max, avg, latest,
					chronological));
		}

		return new HouseEnvironmentReportResponse(house, effectiveFrom, effectiveTo, zoneId, summaries);
	}

	@Transactional(readOnly = true)
	public ControlHistoryReportResponse getControlHistory(String houseId, String deviceId, Pageable pageable) {
		PageResponse<DeviceCommandDetailResponse> commands = this.deviceCommandService.listCommandHistory(houseId,
				deviceId, pageable);
		List<ControlDecisionResponse> decisions = this.controlService.listRecentDecisions(houseId, pageable);
		return new ControlHistoryReportResponse(commands, decisions);
	}

}
