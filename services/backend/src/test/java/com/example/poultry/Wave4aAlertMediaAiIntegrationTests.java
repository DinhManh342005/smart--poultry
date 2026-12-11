package com.example.poultry;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.example.poultry.aiintegration.service.AiServiceClient;
import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.dto.request.CreateUserRequest;
import com.example.poultry.identity.service.IdentityService;
import com.example.poultry.iot.config.IotProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave4aAlertMediaAiIntegrationTests {

	private static final String DEVICE_TOKEN_HEADER = "X-Device-Token";

	// Minimal valid 1x1 transparent PNG
	private static final byte[] ONE_PIXEL_PNG = Base64.getDecoder()
		.decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");

	private static HttpServer mockAiServer;

	private static String mockAiBaseUrl;

	private static Path tempMediaDir;

	private static final ObjectMapper STATIC_MAPPER = new ObjectMapper();

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private IdentityService identityService;

	@Autowired
	private IotProperties iotProperties;

	@Autowired
	private AiServiceClient aiServiceClient;

	@BeforeAll
	static void startMockAiServer() throws IOException {
		tempMediaDir = Files.createTempDirectory("smart-poultry-media-it-");
		mockAiServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);

		mockAiServer.createContext("/internal/v1/vision/detect", exchange -> {
			JsonNode req = STATIC_MAPPER.readTree(exchange.getRequestBody());
			if (!req.hasNonNull("job_id") || !req.hasNonNull("media_url")) {
				sendJson(exchange, 422,
						Map.of("error_code", "VALIDATION_ERROR", "message", "missing job_id/media_url"));
				return;
			}
			Map<String, Object> body = Map.of("request_id", req.get("job_id").asText(), "task_type", "DETECTION",
					"model_name", "yolov11s_chicken", "model_version", "1.0.0", "generated_at",
					Instant.now().toString(), "result_schema_version", "1.0", "warnings",
					List.of(Map.of("code", "DENSE_CLUSTERING_DETECTED", "message", "1 dense cluster detected")),
					"result",
					Map.of("detections", List.of(), "sampled_frame_stats", List.of(), "count_per_frame", List.of(24),
							"region_distribution", List.of(), "dense_clusters",
							List.of(Map.of("cluster_id", 0, "frame_index", 0, "member_count", 12, "centroid_x", 0.5,
									"centroid_y", 0.5, "spread_radius", 0.08)),
							"annotated_artifacts", List.of("artifacts/annotated/frame_0.jpg"), "processing_time_ms", 42,
							"frames_processed", 1, "media_width", 640, "media_height", 480));
			sendJson(exchange, 200, body);
		});

		mockAiServer.createContext("/internal/v1/timeseries/anomaly", exchange -> {
			JsonNode req = STATIC_MAPPER.readTree(exchange.getRequestBody());
			JsonNode series = req.path("series");
			if (!req.hasNonNull("house_id") || !series.isArray() || series.size() < 10) {
				sendJson(exchange, 422, Map.of("error_code", "VALIDATION_ERROR", "message", "min 10 series required"));
				return;
			}
			for (JsonNode pt : series) {
				if ("STALE".equals(pt.path("quality").asText())) {
					sendJson(exchange, 422, Map.of("error_code", "VALIDATION_ERROR", "message", "STALE not allowed"));
					return;
				}
			}
			String now = Instant.now().toString();
			Map<String, Object> body = Map.of("request_id", UUID.randomUUID().toString(), "task_type", "ANOMALY",
					"model_name", "chronos_residual_ensemble", "model_version", "1.0.0", "generated_at", now,
					"result_schema_version", "1.0", "warnings", List.of(), "result",
					Map.of("metric", req.get("metric").asText(), "anomaly_score", 0.88, "flags",
							List.of(Map.of("timestamp", now, "value", 37.5, "expected_range", List.of(26.0, 31.0),
									"anomaly_score", 0.91, "severity", "HIGH", "rule_triggered", "zscore_spike")),
							"evaluated_window", List.of(now, now), "evidence", Map.of("z_max", 3.8),
							"model_or_rule_version", "1.0.0", "baseline_method", "chronos_residual_ensemble"));
			sendJson(exchange, 200, body);
		});

		mockAiServer.createContext("/internal/v1/timeseries/forecast", exchange -> {
			JsonNode req = STATIC_MAPPER.readTree(exchange.getRequestBody());
			JsonNode history = req.path("history");
			if (!req.hasNonNull("house_id") || !history.isArray() || history.size() < 30) {
				sendJson(exchange, 422, Map.of("error_code", "VALIDATION_ERROR", "message", "min 30 history required"));
				return;
			}
			String target = Instant.now().plus(15, ChronoUnit.MINUTES).toString();
			String now = Instant.now().toString();
			Map<String, Object> body = Map.of("request_id", UUID.randomUUID().toString(), "task_type", "FORECAST",
					"model_name", "chronos_bolt_tiny", "model_version", "amazon/chronos-bolt-tiny", "generated_at", now,
					"result_schema_version", "1.0", "warnings", List.of(), "result",
					Map.of("metric", req.get("metric").asText(), "horizon_minutes", req.get("horizon_minutes").asInt(),
							"forecasts",
							List.of(Map.of("target_time", target, "horizon_seconds", 900, "value", 34.2, "uncertainty",
									0.6)),
							"input_window", List.of(now, now), "baseline_comparison",
							Map.of("selected_model", "chronos_bolt_tiny", "persistence_mae", 0.45)));
			sendJson(exchange, 200, body);
		});

		mockAiServer.createContext("/internal/v1/risk/evaluate", exchange -> {
			JsonNode req = STATIC_MAPPER.readTree(exchange.getRequestBody());
			JsonNode sensorValues = req.path("sensor_values");
			if (!sensorValues.isArray() || sensorValues.isEmpty()
					|| !sensorValues.get(0).path("threshold_config").hasNonNull("critical_max")
					|| !req.hasNonNull("flock_age_days") || !"brooding".equals(req.path("flock_stage").asText())) {
				sendJson(exchange, 422, Map.of("error_code", "VALIDATION_ERROR", "message",
						"missing threshold_config or flock context"));
				return;
			}
			String now = Instant.now().toString();
			Map<String, Object> body = Map.of("request_id", UUID.randomUUID().toString(), "task_type", "RISK",
					"model_name", "risk_rule_aggregator", "model_version", "1.0.0", "generated_at", now,
					"result_schema_version", "1.0", "warnings", List.of(), "result",
					Map.of("level", "PRIORITY_CHECK", "evidence",
							List.of(Map.of("source", "SENSOR", "metric", "TEMPERATURE", "value", 37.5, "description",
									"Temperature above critical_max", "timestamp", now, "confidence", 1.0)),
							"source_timestamps", List.of(now), "recommendations",
							List.of(Map.of("action_code", "INCREASE_VENTILATION", "target_type", "HOUSE", "target_id",
									req.get("house_id").asText(), "reason", "High heat stress risk during brooding",
									"evidence", List.of(), "valid_until",
									Instant.now().plus(15, ChronoUnit.MINUTES).toString(), "requires_human_approval",
									true, "safety_constraints", List.of("max_fan_speed_100%"), "priority", "HIGH")),
							"contributing_factors", Map.of("sensor", 1.0, "flock", 0.2, "composite_score", 0.78),
							"rule_version", "1.0.0"));
			sendJson(exchange, 200, body);
		});

		mockAiServer.start();
		mockAiBaseUrl = "http://127.0.0.1:" + mockAiServer.getAddress().getPort();
	}

	@AfterAll
	static void stopMockAiServer() {
		if (mockAiServer != null) {
			mockAiServer.stop(0);
		}
	}

	@DynamicPropertySource
	static void registerDynamicProperties(DynamicPropertyRegistry registry) {
		registry.add("app.ai.base-url", () -> mockAiBaseUrl);
		registry.add("app.media.storage-dir", () -> tempMediaDir.toString());
	}

	@Test
	void givenFarmHouseFlockAndDevice_whenRunAlertMediaAndAiFlowsAndSimulateAiOffline_thenAllContractsAndSafeguardsHold()
			throws Exception {
		this.aiServiceClient.setBaseUrlOverride(mockAiBaseUrl);

		String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		String mgrUser = "mgr_w4a_" + suffix.toLowerCase();
		String mgrPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(mgrUser, mgrUser + "@smartpoultry.local", mgrPass,
				"Wave 4A Manager", null, Set.of(RoleCode.FARM_MANAGER), null), null);
		String token = login(mgrUser, mgrPass);

		// 1. Setup Farm, House, Thresholds, Active Flock (10 days -> BROODING), and
		// Gateway Device
		String farmId = createFarm(token, "FARM_W4A_" + suffix);
		String houseCode = "HOUSE_W4A_" + suffix;
		String houseId = createHouse(token, farmId, houseCode);
		String deviceCode = "ESP32_W4A_" + suffix;
		String deviceId = registerDevice(token, houseId, deviceCode);

		String thresholdJson = """
				[
				  {
				    "metric": "TEMPERATURE",
				    "minNormal": 26.0,
				    "maxNormal": 31.0,
				    "minAttention": 24.0,
				    "maxAttention": 33.0,
				    "minCritical": 20.0,
				    "maxCritical": 36.0,
				    "unit": "CEL"
				  }
				]
				""";
		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/thresholds", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(thresholdJson))
			.andExpect(status().isOk());

		String flockId = createActiveBroodingFlock(token, houseId, "FLOCK_W4A_" + suffix);

		// 2. Telemetry breaches WARNING threshold -> creates deduplicated alert, then
		// escalates to CRITICAL, then full lifecycle
		String deviceToken = this.iotProperties.sharedDeviceToken();
		Instant baseTime = Instant.now().truncatedTo(ChronoUnit.SECONDS);

		ingestSingleTemp(deviceToken, deviceCode, houseCode, "msg-warn-1-" + suffix, baseTime.minusSeconds(120), 34.2);
		ingestSingleTemp(deviceToken, deviceCode, houseCode, "msg-warn-2-" + suffix, baseTime.minusSeconds(110), 34.5);

		MvcResult alertsAfterWarn = this.mockMvc
			.perform(get("/api/v1/alerts").param("houseId", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.totalElements").value(1))
			.andExpect(jsonPath("$.data.content[0].alertType").value("THRESHOLD_EXCEEDED"))
			.andExpect(jsonPath("$.data.content[0].severity").value("WARNING"))
			.andExpect(jsonPath("$.data.content[0].flockId").value(flockId))
			.andReturn();
		String thresholdAlertId = readJson(alertsAfterWarn).at("/data/content/0/id").asText();

		// Escalate same deduplicated alert to CRITICAL
		ingestSingleTemp(deviceToken, deviceCode, houseCode, "msg-crit-1-" + suffix, baseTime.minusSeconds(100), 37.5);
		this.mockMvc
			.perform(get("/api/v1/alerts/{alertId}", thresholdAlertId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + token))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.severity").value("CRITICAL"));

		// Acknowledge -> IN_PROGRESS -> RESOLVED
		this.mockMvc
			.perform(post("/api/v1/alerts/{alertId}/acknowledge", thresholdAlertId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + token))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("ACKNOWLEDGED"));

		this.mockMvc
			.perform(post("/api/v1/alerts/{alertId}/status", thresholdAlertId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("status", "RESOLVED"))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("RESOLVED"))
			.andExpect(jsonPath("$.data.resolvedAt").isNotEmpty());

		// 3. Media upload validation & async Vision job
		MockMultipartFile badExe = new MockMultipartFile("file", "malware.exe", "application/octet-stream",
				new byte[] { 1, 2, 3 });
		this.mockMvc
			.perform(multipart("/api/v1/media").file(badExe).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));

		MockMultipartFile validPng = new MockMultipartFile("file", "broiler_cam.png", "image/png", ONE_PIXEL_PNG);
		MvcResult mediaRes = this.mockMvc
			.perform(multipart("/api/v1/media").file(validPng)
				.param("houseId", houseId)
				.param("flockId", flockId)
				.param("sourceType", "REAL_OBSERVATION")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.mediaType").value("IMAGE"))
			.andExpect(jsonPath("$.data.width").value(1))
			.andReturn();
		String mediaId = readJson(mediaRes).at("/data/id").asText();

		this.mockMvc
			.perform(get("/api/v1/media/{mediaId}/content", mediaId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + token))
			.andExpect(status().isOk());

		MvcResult jobRes = this.mockMvc
			.perform(post("/api/v1/media/{mediaId}/analysis-jobs", mediaId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("taskType", "DETECTION", "parameters",
						Map.of("confidenceThreshold", 0.3, "saveAnnotated", true)))))
			.andExpect(status().isCreated())
			.andReturn();
		String jobId = readJson(jobRes).at("/data/jobId").asText();

		Awaitility.await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> {
			this.mockMvc
				.perform(get("/api/v1/analysis-jobs/{jobId}", jobId).header(HttpHeaders.AUTHORIZATION,
						"Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.status").value("SUCCEEDED"))
				.andExpect(jsonPath("$.data.modelName").value("yolov11s_chicken"));
		});

		this.mockMvc
			.perform(get("/api/v1/analysis-jobs/{jobId}/result", jobId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + token))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.result.countPerFrame[0]").value(24))
			.andExpect(jsonPath("$.data.result.denseClusters[0].memberCount").value(12))
			.andExpect(jsonPath("$.data.artifactStorageKey").value("artifacts/annotated/frame_0.jpg"));

		// 4. Time-series STALE filtering & min-point guardrails (currently 3 fresh
		// points;
		// add 5 fresh + 4 STALE = 8 fresh + 4 STALE -> anomaly must still reject < 10!)
		for (int i = 0; i < 5; i++) {
			ingestSingleTemp(deviceToken, deviceCode, houseCode, "msg-fresh-pre-" + i + "-" + suffix,
					baseTime.minusSeconds(90 - i), 29.0 + (i * 0.1));
		}
		for (int i = 0; i < 4; i++) {
			ingestSingleTemp(deviceToken, deviceCode, houseCode, "msg-stale-" + i + "-" + suffix,
					baseTime.minus(20 + i, ChronoUnit.MINUTES), 28.0);
		}

		this.mockMvc
			.perform(post("/api/v1/ai/anomaly-analysis").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("houseId", houseId, "metrics", List.of("TEMPERATURE")))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		// Add 22 more fresh points -> total 30 non-stale points -> both Anomaly (>=10)
		// and
		// Forecast (>=30) succeed
		for (int i = 0; i < 22; i++) {
			ingestSingleTemp(deviceToken, deviceCode, houseCode, "msg-fresh-main-" + i + "-" + suffix,
					baseTime.minusSeconds(60 - i), 29.5 + (i % 3) * 0.2);
		}

		this.mockMvc
			.perform(post("/api/v1/ai/anomaly-analysis").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("houseId", houseId, "metrics", List.of("TEMPERATURE")))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.anomalyScore").value(0.88))
			.andExpect(jsonPath("$.data.flags[0].expectedRange[0]").value(26.0))
			.andExpect(jsonPath("$.data.modelName").value("chronos_residual_ensemble"));

		this.mockMvc
			.perform(post("/api/v1/ai/forecast").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("houseId", houseId, "metric", "TEMPERATURE", "horizonMinutes", 15))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.value").value(34.2))
			.andExpect(jsonPath("$.data.horizonSeconds").value(900))
			.andExpect(jsonPath("$.data.baselineComparison.selectedModel").value("chronos_bolt_tiny"));

		// 5. Holistic Risk Evaluation combines Waves 1+2+3 & never auto-creates
		// device_commands
		this.mockMvc
			.perform(post("/api/v1/ai/risk-evaluation").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.level").value("PRIORITY_CHECK"))
			.andExpect(jsonPath("$.data.flockAgeDays").value(10))
			.andExpect(jsonPath("$.data.flockStage").value("BROODING"))
			.andExpect(jsonPath("$.data.recommendations[0].actionCode").value("INCREASE_VENTILATION"))
			.andExpect(jsonPath("$.data.recommendations[0].requiresHumanApproval").value(true));

		this.mockMvc
			.perform(get("/api/v1/devices/{deviceId}/commands", deviceId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + token))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.totalElements").value(0));

		// 6. Simulate AI Service offline -> 503 AI_SERVICE_UNAVAILABLE while core house
		// overview stays healthy (NFR-004)
		this.aiServiceClient.setBaseUrlOverride("http://127.0.0.1:1");
		try {
			this.mockMvc
				.perform(post("/api/v1/ai/risk-evaluation").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON)
					.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId))))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.error.code").value("AI_SERVICE_UNAVAILABLE"));

			MvcResult failedJobRes = this.mockMvc
				.perform(post("/api/v1/media/{mediaId}/analysis-jobs", mediaId)
					.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON)
					.content(this.objectMapper.writeValueAsString(Map.of("taskType", "DETECTION"))))
				.andExpect(status().isCreated())
				.andReturn();
			String failedJobId = readJson(failedJobRes).at("/data/jobId").asText();

			Awaitility.await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> {
				this.mockMvc
					.perform(get("/api/v1/analysis-jobs/{jobId}", failedJobId).header(HttpHeaders.AUTHORIZATION,
							"Bearer " + token))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.data.status").value("FAILED"));
			});

			this.mockMvc
				.perform(get("/api/v1/houses/{houseId}/overview", houseId).header(HttpHeaders.AUTHORIZATION,
						"Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.openAlertCount").isNumber());
		}
		finally {
			this.aiServiceClient.setBaseUrlOverride(mockAiBaseUrl);
		}
	}

	private static void sendJson(HttpExchange exchange, int status, Object payload) throws IOException {
		byte[] bytes = STATIC_MAPPER.writeValueAsBytes(payload);
		exchange.getResponseHeaders().add("Content-Type", "application/json");
		exchange.sendResponseHeaders(status, bytes.length);
		try (OutputStream os = exchange.getResponseBody()) {
			os.write(bytes);
		}
		exchange.close();
	}

	private void ingestSingleTemp(String deviceToken, String deviceCode, String houseCode, String messageId,
			Instant measuredAt, double tempValue) throws Exception {
		Map<String, Object> payload = Map.of("deviceId", deviceCode, "houseId", houseCode, "zoneId", "ZONE_A",
				"messageId", messageId, "measuredAt", measuredAt.toString(), "sourceType", "SIMULATED", "readings",
				List.of(Map.of("metric", "TEMPERATURE", "value", tempValue, "unit", "CEL", "quality", "GOOD")));
		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(payload)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.accepted").value(true));
	}

	private String login(String username, String password) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("username", username, "password", password))))
			.andExpect(status().isOk())
			.andReturn();
		return readJson(res).at("/data/accessToken").asText();
	}

	private String createFarm(String token, String code) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/farms").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("code", code, "name", "Wave 4A Farm"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createHouse(String token, String farmId, String code) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/houses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("farmId", farmId, "code", code, "name", "Wave 4A House", "capacity", 1500))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createActiveBroodingFlock(String token, String houseId, String code) throws Exception {
		LocalDate start = LocalDate.now(ZoneOffset.UTC).minusDays(10);
		MvcResult res = this.mockMvc.perform(post("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
			.contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "code", code, "breedType",
					"ROSS_308", "startDate", start.toString(), "initialCount", 800, "sourceType", "REAL_OBSERVATION"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String registerDevice(String token, String houseId, String deviceCode) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/devices").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "deviceCode", deviceCode,
						"deviceType", "GATEWAY", "protocol", "HTTP"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private JsonNode readJson(MvcResult result) throws Exception {
		return this.objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
	}

}
