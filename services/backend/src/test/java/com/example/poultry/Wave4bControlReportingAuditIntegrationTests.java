package com.example.poultry;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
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
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave4bControlReportingAuditIntegrationTests {

	private static final String DEVICE_TOKEN_HEADER = "X-Device-Token";

	private static HttpServer mockAiServer;

	private static String mockAiBaseUrl;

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
		mockAiServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		mockAiServer.createContext("/internal/v1/risk/evaluate", exchange -> {
			JsonNode req = STATIC_MAPPER.readTree(exchange.getRequestBody());
			String now = Instant.now().toString().replace("Z", "+00:00");
			String validUntil = Instant.now().plus(20, ChronoUnit.MINUTES).toString().replace("Z", "+00:00");
			Map<String, Object> body = Map.of("request_id", UUID.randomUUID().toString(), "task_type", "RISK",
					"model_name", "risk_rule_aggregator", "model_version", "1.0.0", "generated_at", now,
					"result_schema_version", "1.0", "warnings", List.of(), "result",
					Map.of("level", "PRIORITY_CHECK", "evidence",
							List.of(Map.of("source", "SENSOR", "metric", "TEMPERATURE", "value", 36.8, "description",
									"Critical heat stress", "timestamp", now, "confidence", 1.0)),
							"source_timestamps", List.of(now), "recommendations",
							List.of(Map.of("action_code", "INCREASE_VENTILATION", "target_type", "DEVICE", "target_id",
									"fan_main", "reason", "Increase airflow to mitigate heat stress", "evidence",
									List.of(), "valid_until", validUntil, "requires_human_approval", true,
									"safety_constraints", List.of("max_fan_speed_100%"), "priority", "HIGH"),
									Map.of("action_code", "CHECK_WATER_SYSTEM", "target_type", "STAFF", "target_id",
											"farm_staff", "reason", "Ensure cool drinking water availability",
											"evidence", List.of(), "valid_until", validUntil, "requires_human_approval",
											true, "safety_constraints", List.of(), "priority", "MEDIUM")),
							"contributing_factors", Map.of("sensor", 1.0, "composite_score", 0.8), "rule_version",
							"1.0.0"));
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

	@Test
	void givenFullFarmSetup_whenManageControlPolicyAcceptRejectAiRecommendationsAndQueryReportsAndAudits_thenEndToEndFlowSucceeds()
			throws Exception {
		this.aiServiceClient.setBaseUrlOverride(mockAiBaseUrl);

		String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		String adminUser = "adm_w4b_" + suffix.toLowerCase();
		String adminPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(adminUser, adminUser + "@smartpoultry.local", adminPass,
				"Wave 4B Admin", null, Set.of(RoleCode.ADMIN), null), null);
		String adminToken = login(adminUser, adminPass);

		String mgrUser = "mgr_w4b_" + suffix.toLowerCase();
		String mgrPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(mgrUser, mgrUser + "@smartpoultry.local", mgrPass,
				"Wave 4B Manager", null, Set.of(RoleCode.FARM_MANAGER), null), null);
		String mgrToken = login(mgrUser, mgrPass);

		// 1. Setup Farm, House, Flock, Feed/Water, Device, and Telemetry
		String farmId = createFarm(mgrToken, "FARM_W4B_" + suffix);
		String houseCode = "HOUSE_W4B_" + suffix;
		String houseId = createHouse(mgrToken, farmId, houseCode);
		String flockId = createFlock(mgrToken, houseId, "FLOCK_W4B_" + suffix);
		String deviceCode = "ESP32_W4B_" + suffix;
		String deviceId = registerDevice(mgrToken, houseId, deviceCode);

		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/feed-records", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("recordDate", LocalDate.now(ZoneOffset.UTC).toString(), "amount", 45.5, "unit", "KG"))))
			.andExpect(status().isCreated());

		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/water-records", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("recordDate", LocalDate.now(ZoneOffset.UTC).toString(), "amount", 92.0, "unit", "L"))))
			.andExpect(status().isCreated());

		String deviceToken = this.iotProperties.sharedDeviceToken();
		Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
		ingestTelemetry(deviceToken, deviceCode, houseCode, "msg-w4b-1-" + suffix, now.minusSeconds(30), 32.0);
		ingestTelemetry(deviceToken, deviceCode, houseCode, "msg-w4b-2-" + suffix, now.minusSeconds(10), 36.8);

		// 2. Control Mode & Policy versioning + AUTOMATIC block (DEC-015)
		this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/control-mode", houseId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.mode").value("MANUAL"))
			.andExpect(jsonPath("$.data.enabled").value(true));

		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-mode", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "AUTOMATIC"))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		MvcResult policyRes = this.mockMvc
			.perform(post("/api/v1/houses/{houseId}/control-policies", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("name", "Brooding Safe Ventilation Policy", "config", Map.of("hysteresisC", 1.0),
								"safetyBounds", Map.of("minFanSpeed", 20, "maxFanSpeed", 85), "active", true))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.version").value(1))
			.andExpect(jsonPath("$.data.active").value(true))
			.andReturn();
		String policyId = readJson(policyRes).at("/data/id").asText();

		this.mockMvc
			.perform(
					put("/api/v1/houses/{houseId}/control-policies/{policyId}", houseId, policyId)
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(this.objectMapper.writeValueAsString(Map.of("name",
								"Brooding Safe Ventilation Policy v2", "config", Map.of("hysteresisC", 1.5),
								"safetyBounds", Map.of("minFanSpeed", 20, "maxFanSpeed", 85), "active", true))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.version").value(2));

		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-mode", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("mode", "AI_ASSISTED", "policyId", policyId, "enabled", true))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.mode").value("AI_ASSISTED"))
			.andExpect(jsonPath("$.data.policyId").value(policyId));

		// 3. Risk Evaluation persists recommendations -> Accept 1st (clamped to
		// maxFanSpeed=85 -> dispatches AI_ASSISTED command) & Reject 2nd
		MvcResult riskRes = this.mockMvc
			.perform(post("/api/v1/ai/risk-evaluation").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.recommendations.length()").value(2))
			.andReturn();
		JsonNode recs = readJson(riskRes).at("/data/recommendations");
		String fanRecId = recs.get(0).path("recommendationId").asText();
		String waterRecId = recs.get(1).path("recommendationId").asText();
		assertThat(fanRecId).isNotBlank();
		assertThat(waterRecId).isNotBlank();

		MvcResult acceptRes = this.mockMvc
			.perform(post("/api/v1/recommendations/{recId}/accept", fanRecId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("ACCEPTED"))
			.andExpect(jsonPath("$.data.executed").value(true))
			.andExpect(jsonPath("$.data.deviceId").value(deviceId))
			.andExpect(jsonPath("$.data.commandType").value("SET_SPEED"))
			.andExpect(jsonPath("$.data.desiredState.speed").value(85))
			.andReturn();
		String commandId = readJson(acceptRes).at("/data/commandId").asText();

		// Re-accepting already processed recommendation returns 409
		this.mockMvc
			.perform(post("/api/v1/recommendations/{recId}/accept", fanRecId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isConflict())
			.andExpect(jsonPath("$.error.code").value("RESOURCE_CONFLICT"));

		// Device polls & ACKs the AI_ASSISTED command
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", deviceCode).header(DEVICE_TOKEN_HEADER,
					deviceToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data[0].commandId").value(commandId))
			.andExpect(jsonPath("$.data[0].sourceMode").value("AI_ASSISTED"))
			.andExpect(jsonPath("$.data[0].desiredState.speed").value(85));

		this.mockMvc
			.perform(post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", deviceCode, commandId)
				.header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("status", "ACKNOWLEDGED", "actualState", Map.of("speed", 85)))))
			.andExpect(status().isOk());

		// Reject 2nd recommendation -> no extra command created
		this.mockMvc
			.perform(post("/api/v1/recommendations/{recId}/reject", waterRecId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("reason", "Water pressure already verified"))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("REJECTED"))
			.andExpect(jsonPath("$.data.executed").value(false));

		// House recommendations listing reflects ACCEPTED (with dispatched command) &
		// REJECTED decisions
		MvcResult recListRes = this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/recommendations", houseId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(2))
			.andReturn();
		String recListRaw = recListRes.getResponse().getContentAsString(StandardCharsets.UTF_8);
		assertThat(recListRaw).contains(fanRecId, waterRecId, commandId, "ACCEPTED", "REJECTED");

		// Direct AUTOMATIC device command is also blocked until DEC-015 is approved and
		// audited
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceId}/commands", deviceId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.header("Idempotency-Key", "auto-blocked-" + suffix)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("commandType", "TURN_ON", "sourceMode", "AUTOMATIC"))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		// 4. Reporting & Dashboard & Correlation ID & Audit Logs
		this.mockMvc
			.perform(get("/api/v1/dashboard/summary").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.header("X-Request-Id", "req-dash-w4b-01"))
			.andExpect(status().isOk())
			.andExpect(header().string("X-Request-Id", "req-dash-w4b-01"))
			.andExpect(jsonPath("$.meta.requestId").value("req-dash-w4b-01"))
			.andExpect(jsonPath("$.data.counts.totalFarms").isNumber())
			.andExpect(jsonPath("$.data.farms").isArray())
			.andExpect(jsonPath("$.data.houses").isArray())
			.andExpect(jsonPath("$.data.latestSensors").isArray());

		this.mockMvc
			.perform(get("/api/v1/reports/flocks/{flockId}", flockId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.flock.id").value(flockId))
			.andExpect(jsonPath("$.data.summary.totalFeedKg").value(45.5))
			.andExpect(jsonPath("$.data.summary.totalWaterL").value(92.0))
			.andExpect(jsonPath("$.data.summary.survivalRatePercent").value(100.0));

		this.mockMvc
			.perform(get("/api/v1/reports/houses/{houseId}/environment", houseId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.metrics[0].metric").value("TEMPERATURE"))
			.andExpect(jsonPath("$.data.metrics[0].sampleCount").value(2))
			.andExpect(jsonPath("$.data.metrics[0].minValue").value(32.0))
			.andExpect(jsonPath("$.data.metrics[0].maxValue").value(36.8));

		this.mockMvc
			.perform(get("/api/v1/reports/control-history").param("houseId", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.commands.totalElements").value(1))
			.andExpect(jsonPath("$.data.commands.content[0].status").value("ACKNOWLEDGED"))
			.andExpect(jsonPath("$.data.decisions.length()").value(2));

		// FARM_MANAGER cannot access admin audit logs (403); ADMIN sees full audit trail
		this.mockMvc.perform(get("/api/v1/admin/audit-logs").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isForbidden());

		MvcResult auditsRes = this.mockMvc
			.perform(get("/api/v1/admin/audit-logs").param("size", "50")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
			.andExpect(status().isOk())
			.andReturn();
		String auditsRaw = auditsRes.getResponse().getContentAsString(StandardCharsets.UTF_8);
		assertThat(auditsRaw).contains("CONTROL_MODE_CHANGE_BLOCKED", "CONTROL_POLICY_UPSERTED", "CONTROL_MODE_UPDATED",
				"DEVICE_COMMAND_CREATED", "DEVICE_COMMAND_BLOCKED", "RECOMMENDATION_ACCEPTED",
				"RECOMMENDATION_REJECTED");

		// Audit log filtering by action works cleanly for UI display
		this.mockMvc
			.perform(get("/api/v1/admin/audit-logs").param("action", "RECOMMENDATION_ACCEPTED")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.content[0].action").value("RECOMMENDATION_ACCEPTED"));

		// 5. GlobalExceptionHandler returns 400/404 instead of 500 on bad query param or
		// unknown path
		this.mockMvc
			.perform(get("/api/v1/alerts").param("status", "INVALID_STATUS")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));

		this.mockMvc
			.perform(get("/api/v1/non-existent-endpoint").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.error.code").value("RESOURCE_NOT_FOUND"));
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

	private void ingestTelemetry(String deviceToken, String deviceCode, String houseCode, String messageId,
			Instant measuredAt, double tempValue) throws Exception {
		Map<String, Object> payload = Map.of("deviceId", deviceCode, "houseId", houseCode, "zoneId", "ZONE_A",
				"messageId", messageId, "measuredAt", measuredAt.toString(), "sourceType", "SIMULATED", "readings",
				List.of(Map.of("metric", "TEMPERATURE", "value", tempValue, "unit", "CEL", "quality", "GOOD")));
		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(payload)))
			.andExpect(status().isOk());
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
				.content(this.objectMapper.writeValueAsString(Map.of("code", code, "name", "Wave 4B Farm"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createHouse(String token, String farmId, String code) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/houses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("farmId", farmId, "code", code, "name", "Wave 4B House", "capacity", 1500))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createFlock(String token, String houseId, String code) throws Exception {
		LocalDate start = LocalDate.now(ZoneOffset.UTC).minusDays(8);
		MvcResult res = this.mockMvc.perform(post("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
			.contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "code", code, "breedType",
					"ROSS_308", "startDate", start.toString(), "initialCount", 600, "sourceType", "REAL_OBSERVATION"))))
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
