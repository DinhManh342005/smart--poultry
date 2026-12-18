package com.example.poultry.aiintegration.service;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.example.poultry.aiintegration.config.AiClientProperties;
import com.example.poultry.aiintegration.domain.AnalysisJobEntity;
import com.example.poultry.aiintegration.dto.request.AnomalyAnalysisRequest;
import com.example.poultry.aiintegration.dto.request.CreateAnalysisJobRequest;
import com.example.poultry.aiintegration.dto.request.ForecastAnalysisRequest;
import com.example.poultry.aiintegration.dto.request.RiskEvaluationRequest;
import com.example.poultry.aiintegration.dto.response.AnalysisJobCreatedResponse;
import com.example.poultry.aiintegration.dto.response.AnalysisJobResponse;
import com.example.poultry.aiintegration.dto.response.AnalysisResultResponse;
import com.example.poultry.aiintegration.dto.response.AnomalyAnalysisResponse;
import com.example.poultry.aiintegration.dto.response.ForecastAnalysisResponse;
import com.example.poultry.aiintegration.dto.response.RiskEvaluationResponse;
import com.example.poultry.alert.domain.AlertSeverity;
import com.example.poultry.alert.domain.AlertType;
import com.example.poultry.alert.service.AlertPublisher;
import com.example.poultry.alert.service.AlertPublisher.AlertDraft;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.farm.service.HouseCatalogService.HouseThresholdSnapshot;
import com.example.poultry.flock.service.FlockCatalogService;
import com.example.poultry.flock.service.FlockCatalogService.ActiveFlockContext;
import com.example.poultry.iot.domain.SensorMetric;
import com.example.poultry.iot.service.TelemetryQueryService;
import com.example.poultry.iot.service.TelemetryQueryService.LatestSensorSnapshot;
import com.example.poultry.iot.service.TelemetryQueryService.SensorPoint;
import com.example.poultry.media.domain.MediaStorageProvider;
import com.example.poultry.media.domain.MediaUploadStatus;
import com.example.poultry.media.service.MediaCatalogService;
import com.example.poultry.media.service.MediaCatalogService.MediaSummary;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

@Service
public class AiIntegrationService {

	private static final Logger log = LoggerFactory.getLogger(AiIntegrationService.class);

	private static final int MIN_ANOMALY_POINTS = 10;

	private static final int MIN_FORECAST_POINTS = 30;

	private static final int MAX_SERIES_POINTS = 500;

	private final AiServiceClient aiServiceClient;

	private final AiClientProperties aiProperties;

	private final AnalysisJobPersistenceService jobPersistenceService;

	private final MediaCatalogService mediaCatalogService;

	private final HouseCatalogService houseCatalogService;

	private final FlockCatalogService flockCatalogService;

	private final TelemetryQueryService telemetryQueryService;

	private final AlertPublisher alertPublisher;

	private final ObjectMapper objectMapper;

	private final Executor aiVisionTaskExecutor;

	private final ObjectProvider<RecommendationRegistry> recommendationRegistryProvider;

	private final HouseAccessService houseAccessService;

	public AiIntegrationService(AiServiceClient aiServiceClient, AiClientProperties aiProperties,
			AnalysisJobPersistenceService jobPersistenceService, MediaCatalogService mediaCatalogService,
			HouseCatalogService houseCatalogService, FlockCatalogService flockCatalogService,
			TelemetryQueryService telemetryQueryService, AlertPublisher alertPublisher, ObjectMapper objectMapper,
			@Qualifier("aiVisionTaskExecutor") Executor aiVisionTaskExecutor,
			ObjectProvider<RecommendationRegistry> recommendationRegistryProvider,
			HouseAccessService houseAccessService) {
		this.aiServiceClient = aiServiceClient;
		this.aiProperties = aiProperties;
		this.jobPersistenceService = jobPersistenceService;
		this.mediaCatalogService = mediaCatalogService;
		this.houseCatalogService = houseCatalogService;
		this.flockCatalogService = flockCatalogService;
		this.telemetryQueryService = telemetryQueryService;
		this.alertPublisher = alertPublisher;
		this.objectMapper = objectMapper;
		this.aiVisionTaskExecutor = aiVisionTaskExecutor;
		this.recommendationRegistryProvider = recommendationRegistryProvider;
		this.houseAccessService = houseAccessService;
	}

	public AnalysisJobCreatedResponse createAnalysisJob(String mediaId, CreateAnalysisJobRequest request) {
		MediaSummary media = this.mediaCatalogService.getMediaSummary(mediaId);
		this.houseAccessService.requireOwnedOrAssignedHouseAccess(media.houseId(), media.uploadedBy());
		if (media.uploadStatus() != MediaUploadStatus.READY) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Media upload is not completed yet (status=" + media.uploadStatus() + ")");
		}
		String actorId = SecurityUtils.requireCurrentUser().userId();

		// Short transaction: commit QUEUED job before any AI network call
		AnalysisJobEntity queuedJob = this.jobPersistenceService.createQueuedJob(media.id(), request.taskType(),
				request.modelName(), request.modelVersion(), request.parameters(), actorId);

		if (this.aiProperties.asyncVisionEnabled()) {
			CompletableFuture.runAsync(() -> executeVisionJob(queuedJob.getId(), media, request.parameters()),
					this.aiVisionTaskExecutor);
		}
		else {
			executeVisionJob(queuedJob.getId(), media, request.parameters());
		}

		return AnalysisJobCreatedResponse.from(queuedJob);
	}

	public AnalysisJobResponse getAnalysisJob(String jobId) {
		AnalysisJobResponse job = this.jobPersistenceService.getJob(jobId);
		requireJobMediaAccess(job.mediaId());
		return job;
	}

	public AnalysisResultResponse getAnalysisJobResult(String jobId) {
		AnalysisJobResponse job = this.jobPersistenceService.getJob(jobId);
		requireJobMediaAccess(job.mediaId());
		return this.jobPersistenceService.getJobResult(jobId);
	}

	public List<AnalysisJobResponse> listRecentAnalysisJobs(int limit) {
		if (!this.houseAccessService.isHouseScopedUser()) {
			return this.jobPersistenceService.listRecentJobs(limit);
		}
		Set<String> assignedHouses = this.houseAccessService.getAssignedHouseIds();
		String currentUserId = SecurityUtils.requireCurrentUser().userId();
		int scanLimit = Math.min(Math.max(limit * 4, limit), 100);
		List<AnalysisJobResponse> filtered = new ArrayList<>();
		for (AnalysisJobResponse job : this.jobPersistenceService.listRecentJobs(scanLimit)) {
			try {
				MediaSummary media = this.mediaCatalogService.getMediaSummary(job.mediaId());
				boolean allowed = (media.houseId() != null && !media.houseId().isBlank())
						? assignedHouses.contains(media.houseId())
						: (media.uploadedBy() != null && media.uploadedBy().equals(currentUserId));
				if (allowed) {
					filtered.add(job);
					if (filtered.size() >= limit) {
						break;
					}
				}
			}
			catch (BusinessException ignored) {
				// Skip orphaned job records if media was removed
			}
		}
		return filtered;
	}

	private void requireJobMediaAccess(String mediaId) {
		if (!this.houseAccessService.isHouseScopedUser()) {
			return;
		}
		MediaSummary media = this.mediaCatalogService.getMediaSummary(mediaId);
		this.houseAccessService.requireOwnedOrAssignedHouseAccess(media.houseId(), media.uploadedBy());
	}

	public AnomalyAnalysisResponse analyzeAnomaly(AnomalyAnalysisRequest request) {
		String houseId = request.houseId().trim();
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);

		SensorMetric metric = resolveRequestedMetric(request);
		if (request.from() != null && request.to() != null && request.from().isAfter(request.to())) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "'from' timestamp must not be after 'to'");
		}

		List<SensorPoint> points = this.telemetryQueryService.listNonStaleSeries(houseId, metric, request.from(),
				request.to(), MAX_SERIES_POINTS);
		if (points.size() < MIN_ANOMALY_POINTS) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "At least " + MIN_ANOMALY_POINTS
					+ " non-stale telemetry points are required for anomaly analysis (found " + points.size() + ")");
		}

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("house_id", houseId);
		payload.put("metric", metric.name());
		payload.put("series", toSnakeCaseTelemetrySeries(points));
		if (request.modelName() != null && !request.modelName().isBlank()) {
			payload.put("model_name", request.modelName().trim());
		}
		if (request.sensitivity() != null) {
			payload.put("sensitivity", request.sensitivity());
		}

		// Execute HTTP inference outside any DB transaction
		JsonNode root = this.aiServiceClient.postInternal("/internal/v1/timeseries/anomaly", payload);
		JsonNode resultNode = root.get("result");

		double anomalyScore = resultNode.path("anomaly_score").asDouble(0.0);
		List<Map<String, Object>> flags = convertJsonArrayToCamelMaps(resultNode.path("flags"));
		Map<String, Object> evidence = convertJsonObjectToCamelMap(resultNode.path("evidence"));
		List<String> evaluatedWindow = new ArrayList<>();
		if (resultNode.path("evaluated_window").isArray()) {
			for (JsonNode item : resultNode.get("evaluated_window")) {
				evaluatedWindow.add(item.asText());
			}
		}
		String baselineMethod = resultNode.path("baseline_method").asText(null);
		String modelName = root.path("model_name").asText();
		String modelVersion = root.path("model_version").asText();
		Instant generatedAt = parseIsoInstant(root.path("generated_at").asText());
		List<Map<String, Object>> warnings = convertJsonArrayToCamelMaps(root.path("warnings"));

		if (!flags.isEmpty() || anomalyScore >= 0.7) {
			boolean hasHighFlag = flags.stream()
				.anyMatch(f -> "HIGH".equalsIgnoreCase(String.valueOf(f.get("severity"))));
			AlertSeverity severity = (hasHighFlag || anomalyScore >= 0.85) ? AlertSeverity.CRITICAL
					: AlertSeverity.WARNING;
			Map<String, Object> alertEvidence = new LinkedHashMap<>();
			alertEvidence.put("source", "AI_ANOMALY");
			alertEvidence.put("metric", metric.name());
			alertEvidence.put("anomalyScore", anomalyScore);
			alertEvidence.put("flagCount", flags.size());
			alertEvidence.put("modelName", modelName);
			alertEvidence.put("modelVersion", modelVersion);
			alertEvidence.put("generatedAt", generatedAt.toString());

			this.alertPublisher.publishOrDeduplicate(new AlertDraft(AlertType.ANOMALY_DETECTED, severity, houseId, null,
					null, "AI anomaly detected on " + metric.name() + " (score=" + anomalyScore + ")",
					"AI Service detected " + flags.size() + " anomalous reading(s) for " + metric.name() + ".",
					alertEvidence, "AI_ANOMALY:" + houseId + ":" + metric.name()));
		}

		return new AnomalyAnalysisResponse(houseId, metric, anomalyScore, flags, evidence, evaluatedWindow,
				baselineMethod, modelName, modelVersion, generatedAt, warnings);
	}

	public ForecastAnalysisResponse forecastEnvironment(ForecastAnalysisRequest request) {
		String houseId = request.houseId().trim();
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);

		int horizonMinutes = request.horizonMinutes() == null ? 10 : request.horizonMinutes();
		Instant from = request.historyMinutes() == null ? null
				: Instant.now().minus(Duration.ofMinutes(request.historyMinutes()));

		List<SensorPoint> history = this.telemetryQueryService.listNonStaleSeries(houseId, request.metric(), from, null,
				MAX_SERIES_POINTS);
		if (history.size() < MIN_FORECAST_POINTS) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "At least " + MIN_FORECAST_POINTS
					+ " non-stale telemetry points are required for forecasting (found " + history.size() + ")");
		}

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("house_id", houseId);
		payload.put("metric", request.metric().name());
		payload.put("horizon_minutes", horizonMinutes);
		payload.put("history", toSnakeCaseTelemetrySeries(history));
		if (request.modelName() != null && !request.modelName().isBlank()) {
			payload.put("model_name", request.modelName().trim());
		}

		JsonNode root = this.aiServiceClient.postInternal("/internal/v1/timeseries/forecast", payload);
		JsonNode resultNode = root.get("result");

		List<Map<String, Object>> forecasts = convertJsonArrayToCamelMaps(resultNode.path("forecasts"));
		if (forecasts.isEmpty()) {
			throw new BusinessException(ErrorCode.AI_RESPONSE_INVALID, "AI Service returned zero forecast points");
		}
		Map<String, Object> lastForecast = forecasts.get(forecasts.size() - 1);
		Instant targetTime = parseIsoInstant(String.valueOf(lastForecast.get("targetTime")));
		int horizonSeconds = ((Number) lastForecast.get("horizonSeconds")).intValue();
		double forecastedValue = ((Number) lastForecast.get("value")).doubleValue();
		Double uncertainty = lastForecast.get("uncertainty") instanceof Number n ? n.doubleValue() : null;

		Map<String, Object> baselineComparison = convertJsonObjectToCamelMap(resultNode.path("baseline_comparison"));
		String modelName = root.path("model_name").asText();
		String modelVersion = root.path("model_version").asText();
		Instant generatedAt = parseIsoInstant(root.path("generated_at").asText());
		List<Map<String, Object>> warnings = convertJsonArrayToCamelMaps(root.path("warnings"));

		maybeTriggerForecastAlert(houseId, request.metric(), BigDecimal.valueOf(forecastedValue), targetTime, modelName,
				modelVersion);

		return new ForecastAnalysisResponse(houseId, request.metric(), horizonMinutes, targetTime, horizonSeconds,
				forecastedValue, uncertainty, forecasts, baselineComparison, modelName, modelVersion, generatedAt,
				warnings);
	}

	public RiskEvaluationResponse evaluateHouseRisk(RiskEvaluationRequest request) {
		String houseId = request.houseId().trim();
		this.houseAccessService.requireHouseAccess(houseId);
		this.houseCatalogService.requireHouseExists(houseId);

		List<LatestSensorSnapshot> latestSensors = this.telemetryQueryService.listLatestNonStaleSensors(houseId);
		if (latestSensors.isEmpty()) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"At least 1 non-stale latest sensor reading is required for risk evaluation");
		}

		Map<String, HouseThresholdSnapshot> thresholdsByMetric = this.houseCatalogService.getHouseThresholds(houseId)
			.stream()
			.collect(Collectors.toMap(HouseThresholdSnapshot::metric, Function.identity(), (a, b) -> a));

		Optional<ActiveFlockContext> activeFlock = this.flockCatalogService.findActiveFlockContextByHouseId(houseId);

		List<Map<String, Object>> sensorValuesPayload = new ArrayList<>();
		for (LatestSensorSnapshot s : latestSensors) {
			Map<String, Object> item = new LinkedHashMap<>();
			item.put("metric", s.metric().name());
			item.put("value", s.value());
			item.put("unit", s.unit());
			item.put("measured_at", s.measuredAt().toString());
			item.put("quality", s.quality().name());

			HouseThresholdSnapshot t = thresholdsByMetric.get(s.metric().name());
			Map<String, Double> thresholdConfig = toAiThresholdConfig(t);
			if (!thresholdConfig.isEmpty()) {
				item.put("threshold_config", thresholdConfig);
			}
			sensorValuesPayload.add(item);
		}

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("house_id", houseId);
		payload.put("sensor_values", sensorValuesPayload);
		if (request.forecasts() != null && !request.forecasts().isEmpty()) {
			payload.put("forecasts", convertMapsToSnakeCase(request.forecasts()));
		}
		if (request.regionObservations() != null && !request.regionObservations().isEmpty()) {
			payload.put("region_observations", convertMapsToSnakeCase(request.regionObservations()));
		}
		activeFlock.ifPresent(flock -> {
			payload.put("flock_age_days", flock.ageInDays());
			payload.put("flock_stage", flock.stage().name().toLowerCase(Locale.ROOT));
		});

		// Call AI Service outside DB transaction; recommendations remain advisory only
		// (BR-CTRL-001)
		JsonNode root = this.aiServiceClient.postInternal("/internal/v1/risk/evaluate", payload);
		JsonNode resultNode = root.get("result");

		String level = resultNode.path("level").asText("NORMAL");
		List<Map<String, Object>> evidence = convertJsonArrayToCamelMaps(resultNode.path("evidence"));
		List<Map<String, Object>> rawRecommendations = convertJsonArrayToCamelMaps(resultNode.path("recommendations"));
		Map<String, Object> contributingFactors = convertJsonObjectToCamelMap(resultNode.path("contributing_factors"));
		String ruleVersion = resultNode.path("rule_version").asText(null);
		String modelName = root.path("model_name").asText();
		String modelVersion = root.path("model_version").asText();
		Instant generatedAt = parseIsoInstant(root.path("generated_at").asText());
		List<Map<String, Object>> warnings = convertJsonArrayToCamelMaps(root.path("warnings"));

		RecommendationRegistry registry = this.recommendationRegistryProvider.getIfAvailable();
		List<Map<String, Object>> recommendations = rawRecommendations;
		if (registry != null && !rawRecommendations.isEmpty()) {
			Map<String, Object> inputContext = new LinkedHashMap<>();
			inputContext.put("riskLevel", level);
			inputContext.put("contributingFactors", contributingFactors);
			activeFlock.ifPresent(f -> {
				inputContext.put("flockId", f.flockId());
				inputContext.put("flockAgeDays", f.ageInDays());
				inputContext.put("flockStage", f.stage().name());
			});
			recommendations = registry.registerAdvisoryRecommendations(houseId, inputContext, rawRecommendations);
		}

		if ("ATTENTION".equalsIgnoreCase(level) || "PRIORITY_CHECK".equalsIgnoreCase(level)) {
			AlertSeverity severity = "PRIORITY_CHECK".equalsIgnoreCase(level) ? AlertSeverity.CRITICAL
					: AlertSeverity.WARNING;
			Map<String, Object> alertEvidence = new LinkedHashMap<>();
			alertEvidence.put("source", "AI_RISK");
			alertEvidence.put("riskLevel", level);
			alertEvidence.put("contributingFactors", contributingFactors);
			alertEvidence.put("recommendationCount", recommendations.size());
			alertEvidence.put("modelName", modelName);
			alertEvidence.put("modelVersion", modelVersion);
			alertEvidence.put("ruleVersion", ruleVersion);

			this.alertPublisher.publishOrDeduplicate(new AlertDraft(AlertType.ANOMALY_DETECTED, severity, houseId,
					activeFlock.map(ActiveFlockContext::flockId).orElse(null), null,
					"AI risk evaluation escalated to " + level, "Holistic house risk evaluation returned " + level
							+ " with " + recommendations.size() + " advisory recommendation(s).",
					alertEvidence, "AI_RISK:" + houseId));
		}

		return new RiskEvaluationResponse(houseId, activeFlock.map(ActiveFlockContext::flockId).orElse(null),
				activeFlock.map(ActiveFlockContext::ageInDays).orElse(null),
				activeFlock.map(f -> f.stage().name()).orElse(null), level, evidence, recommendations,
				contributingFactors, ruleVersion, modelName, modelVersion, generatedAt, warnings);
	}

	private void executeVisionJob(String jobId, MediaSummary media, Map<String, Object> parameters) {
		try {
			this.jobPersistenceService.markJobRunning(jobId);

			Map<String, Object> payload = new LinkedHashMap<>();
			payload.put("job_id", jobId);
			payload.put("media_url", resolveMediaUrlForAi(media));
			if (parameters != null) {
				Object rawSampling = parameters.containsKey("samplingPolicy") ? parameters.get("samplingPolicy")
						: parameters.get("sampling_policy");
				if (rawSampling instanceof Map<?, ?> samplingMap) {
					payload.put("sampling_policy", convertMapToSnakeCase(samplingMap));
				}
				copyOptionalVisionParameter(parameters, "confidenceThreshold", "confidence_threshold", payload);
				copyOptionalVisionParameter(parameters, "maxFramesPerVideo", "max_frames_per_video", payload);
				copyOptionalVisionParameter(parameters, "saveAnnotated", "save_annotated", payload);
				if (parameters.get("regionConfig") instanceof List<?> rawRegions) {
					@SuppressWarnings("unchecked")
					List<Map<String, Object>> castRegions = (List<Map<String, Object>>) rawRegions;
					payload.put("region_config", convertMapsToSnakeCase(castRegions));
				}
			}

			JsonNode root = this.aiServiceClient.postInternal("/internal/v1/vision/detect", payload);
			JsonNode resultNode = root.get("result");

			Map<String, Object> camelResult = convertJsonObjectToCamelMap(resultNode);
			List<Map<String, Object>> warnings = convertJsonArrayToCamelMaps(root.path("warnings"));
			String schemaVersion = root.path("result_schema_version").asText("1.0");
			String modelName = root.path("model_name").asText();
			String modelVersion = root.path("model_version").asText();

			String artifactKey = null;
			JsonNode artifacts = resultNode.path("annotated_artifacts");
			if (artifacts.isArray() && !artifacts.isEmpty()) {
				artifactKey = artifacts.get(0).asText(null);
			}

			Integer mediaWidth = resultNode.hasNonNull("media_width") ? resultNode.get("media_width").asInt() : null;
			Integer mediaHeight = resultNode.hasNonNull("media_height") ? resultNode.get("media_height").asInt() : null;
			BigDecimal durationSec = resultNode.hasNonNull("media_duration_sec")
					? BigDecimal.valueOf(resultNode.get("media_duration_sec").asDouble()) : null;
			this.mediaCatalogService.updateMediaMetadata(media.id(), mediaWidth, mediaHeight, durationSec);

			this.jobPersistenceService.completeJobSucceeded(jobId, modelName, modelVersion, schemaVersion, camelResult,
					artifactKey, warnings);

			JsonNode clusters = resultNode.path("dense_clusters");
			if (clusters.isArray() && !clusters.isEmpty() && media.houseId() != null) {
				Map<String, Object> alertEvidence = new LinkedHashMap<>();
				alertEvidence.put("source", "AI_VISION_CLUSTERING");
				alertEvidence.put("jobId", jobId);
				alertEvidence.put("mediaId", media.id());
				alertEvidence.put("denseClusterCount", clusters.size());
				alertEvidence.put("modelName", modelName);
				alertEvidence.put("modelVersion", modelVersion);

				this.alertPublisher.publishOrDeduplicate(
						new AlertDraft(AlertType.ANOMALY_DETECTED, AlertSeverity.WARNING, media.houseId(),
								media.flockId(), null, "Dense chicken clustering detected in vision analysis",
								"Vision job " + jobId + " detected " + clusters.size()
										+ " dense chicken cluster(s) (potential piling/huddling).",
								alertEvidence, "AI_VISION_CLUSTER:" + media.houseId()));
			}
		}
		catch (Exception ex) {
			log.warn("Vision analysis job {} failed: {}", jobId, ex.getMessage());
			this.jobPersistenceService.markJobFailed(jobId, ex.getMessage());
		}
	}

	private void maybeTriggerForecastAlert(String houseId, SensorMetric metric, BigDecimal predictedValue,
			Instant targetTime, String modelName, String modelVersion) {
		Optional<HouseThresholdSnapshot> thresholdOpt = this.houseCatalogService.getHouseThresholds(houseId)
			.stream()
			.filter(t -> metric.name().equals(t.metric()))
			.findFirst();
		if (thresholdOpt.isEmpty()) {
			return;
		}
		HouseThresholdSnapshot t = thresholdOpt.get();
		AlertSeverity severity = null;
		if ((t.minCritical() != null && predictedValue.compareTo(t.minCritical()) < 0)
				|| (t.maxCritical() != null && predictedValue.compareTo(t.maxCritical()) > 0)) {
			severity = AlertSeverity.CRITICAL;
		}
		else if ((t.minAttention() != null && predictedValue.compareTo(t.minAttention()) < 0)
				|| (t.maxAttention() != null && predictedValue.compareTo(t.maxAttention()) > 0)) {
			severity = AlertSeverity.WARNING;
		}
		if (severity == null) {
			return;
		}

		Map<String, Object> alertEvidence = new LinkedHashMap<>();
		alertEvidence.put("source", "AI_FORECAST");
		alertEvidence.put("metric", metric.name());
		alertEvidence.put("predictedValue", predictedValue);
		alertEvidence.put("targetTime", targetTime.toString());
		alertEvidence.put("modelName", modelName);
		alertEvidence.put("modelVersion", modelVersion);

		this.alertPublisher
			.publishOrDeduplicate(new AlertDraft(AlertType.FORECAST_WARNING, severity, houseId, null, null,
					"Forecasted " + metric.name() + " breach (" + predictedValue + " " + metric.getExpectedUnit() + ")",
					"Short-term forecast predicts " + metric.name() + " will reach " + predictedValue + " "
							+ metric.getExpectedUnit() + " at " + targetTime + ".",
					alertEvidence, "AI_FORECAST:" + houseId + ":" + metric.name()));
	}

	private String resolveMediaUrlForAi(MediaSummary media) {
		if (media.storageProvider() == MediaStorageProvider.S3) {
			return this.mediaCatalogService.generatePresignedGetUrl(media.id());
		}
		String base = this.aiProperties.mediaAccessBaseUrl();
		if (base != null && !base.isBlank()) {
			String trimmed = base.endsWith("/") ? base.substring(0, base.length() - 1) : base.trim();
			return trimmed + "/api/v1/media/" + media.id() + "/content";
		}
		if (media.absolutePath() == null) {
			throw new BusinessException(ErrorCode.INTERNAL_ERROR, "Local media path is unavailable for AI analysis");
		}
		return media.absolutePath().toString();
	}

	private SensorMetric resolveRequestedMetric(AnomalyAnalysisRequest request) {
		if (request.metrics() != null && !request.metrics().isEmpty() && request.metrics().get(0) != null) {
			return request.metrics().get(0);
		}
		if (request.metric() != null) {
			return request.metric();
		}
		throw new BusinessException(ErrorCode.VALIDATION_ERROR, "At least one metric must be specified");
	}

	private List<Map<String, Object>> toSnakeCaseTelemetrySeries(List<SensorPoint> points) {
		List<Map<String, Object>> list = new ArrayList<>(points.size());
		for (SensorPoint p : points) {
			Map<String, Object> m = new LinkedHashMap<>();
			m.put("measured_at", p.measuredAt().toString());
			m.put("value", p.value());
			m.put("quality", p.quality().name());
			list.add(m);
		}
		return list;
	}

	private Map<String, Double> toAiThresholdConfig(HouseThresholdSnapshot t) {
		if (t == null) {
			return Map.of();
		}
		Map<String, Double> cfg = new LinkedHashMap<>();
		if (t.minNormal() != null) {
			cfg.put("normal_min", t.minNormal().doubleValue());
		}
		if (t.maxNormal() != null) {
			cfg.put("normal_max", t.maxNormal().doubleValue());
		}
		if (t.minAttention() != null) {
			cfg.put("attention_min", t.minAttention().doubleValue());
		}
		if (t.maxAttention() != null) {
			cfg.put("attention_max", t.maxAttention().doubleValue());
		}
		if (t.minCritical() != null) {
			cfg.put("critical_min", t.minCritical().doubleValue());
		}
		if (t.maxCritical() != null) {
			cfg.put("critical_max", t.maxCritical().doubleValue());
		}
		return cfg;
	}

	private void copyOptionalVisionParameter(Map<String, Object> params, String camelKey, String snakeKey,
			Map<String, Object> target) {
		Object val = params.containsKey(camelKey) ? params.get(camelKey) : params.get(snakeKey);
		if (val != null) {
			target.put(snakeKey, val);
		}
	}

	private Map<String, Object> convertJsonObjectToCamelMap(JsonNode node) {
		if (node == null || node.isNull() || node.isMissingNode() || !node.isObject()) {
			return Map.of();
		}
		Map<String, Object> result = new LinkedHashMap<>();
		Iterator<Map.Entry<String, JsonNode>> fields = node.fields();
		while (fields.hasNext()) {
			Map.Entry<String, JsonNode> entry = fields.next();
			result.put(snakeToCamel(entry.getKey()), convertJsonValueToCamel(entry.getValue()));
		}
		return result;
	}

	private List<Map<String, Object>> convertJsonArrayToCamelMaps(JsonNode node) {
		if (node == null || !node.isArray()) {
			return List.of();
		}
		List<Map<String, Object>> list = new ArrayList<>();
		for (JsonNode elem : node) {
			if (elem.isObject()) {
				list.add(convertJsonObjectToCamelMap(elem));
			}
		}
		return list;
	}

	private Object convertJsonValueToCamel(JsonNode node) {
		if (node == null || node.isNull() || node.isMissingNode()) {
			return null;
		}
		if (node.isObject()) {
			return convertJsonObjectToCamelMap(node);
		}
		if (node.isArray()) {
			List<Object> arr = new ArrayList<>();
			for (JsonNode item : node) {
				arr.add(convertJsonValueToCamel(item));
			}
			return arr;
		}
		return this.objectMapper.convertValue(node, new TypeReference<Object>() {
		});
	}

	private Instant parseIsoInstant(String raw) {
		return OffsetDateTime.parse(raw).toInstant();
	}

	private List<Map<String, Object>> convertMapsToSnakeCase(List<Map<String, Object>> input) {
		List<Map<String, Object>> out = new ArrayList<>(input.size());
		for (Map<String, Object> map : input) {
			out.add(convertMapToSnakeCase(map));
		}
		return out;
	}

	private Map<String, Object> convertMapToSnakeCase(Map<?, ?> map) {
		Map<String, Object> converted = new LinkedHashMap<>();
		for (Map.Entry<?, ?> e : map.entrySet()) {
			String snakeKey = camelToSnake(String.valueOf(e.getKey()));
			converted.put(snakeKey, convertValueToSnakeCase(e.getValue()));
		}
		return converted;
	}

	private Object convertValueToSnakeCase(Object value) {
		if (value instanceof Map<?, ?> nestedMap) {
			return convertMapToSnakeCase(nestedMap);
		}
		if (value instanceof List<?> nestedList) {
			List<Object> convertedList = new ArrayList<>(nestedList.size());
			for (Object item : nestedList) {
				convertedList.add(convertValueToSnakeCase(item));
			}
			return convertedList;
		}
		return value;
	}

	private String snakeToCamel(String key) {
		if (key == null || !key.contains("_")) {
			return key;
		}
		StringBuilder sb = new StringBuilder(key.length());
		boolean upperNext = false;
		for (int i = 0; i < key.length(); i++) {
			char c = key.charAt(i);
			if (c == '_') {
				upperNext = true;
			}
			else if (upperNext) {
				sb.append(Character.toUpperCase(c));
				upperNext = false;
			}
			else {
				sb.append(c);
			}
		}
		return sb.toString();
	}

	private String camelToSnake(String key) {
		if (key == null || key.isEmpty()) {
			return key;
		}
		StringBuilder sb = new StringBuilder(key.length() + 4);
		for (int i = 0; i < key.length(); i++) {
			char c = key.charAt(i);
			if (Character.isUpperCase(c)) {
				if (i > 0) {
					sb.append('_');
				}
				sb.append(Character.toLowerCase(c));
			}
			else {
				sb.append(c);
			}
		}
		return sb.toString();
	}

}
