package com.example.poultry;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.example.poultry.identity.service.IdentityService;
import com.example.poultry.iot.config.IotProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class IotTelemetryAndCommandIntegrationTests {

	private static final String DEVICE_TOKEN_HEADER = "X-Device-Token";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private IdentityService identityService;

	@Autowired
	private IotProperties iotProperties;

	@Test
	void givenRegisteredGatewayDevice_whenIngestTelemetryQuerySensorsAndExecuteCommandAck_thenFullIotLifecycleSucceeds()
			throws Exception {
		String adminUsername = "iot_admin_" + UUID.randomUUID().toString().substring(0, 6);
		String adminPassword = "Pw-" + UUID.randomUUID();
		this.identityService.ensureBootstrapAdmin(adminUsername, adminUsername + "@smartpoultry.local", adminPassword);

		// Create dedicated admin if another test already bootstrapped users
		String bearerToken = obtainAdminToken(adminUsername, adminPassword);

		// 1. Create Farm, House, and Gateway Device
		String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		String farmCode = "FARM_IOT_" + suffix;
		String houseCode = "HOUSE_IOT_" + suffix;
		String deviceCode = "ESP32_IOT_" + suffix;

		String farmId = createFarm(bearerToken, farmCode);
		String houseId = createHouse(bearerToken, farmId, houseCode);
		String deviceId = registerGatewayDevice(bearerToken, houseId, deviceCode);

		String deviceToken = this.iotProperties.sharedDeviceToken();
		Instant freshTime = Instant.now().truncatedTo(ChronoUnit.MILLIS);

		// 2. Reject invalid device token (401) and wrong house binding (403)
		Map<String, Object> validPayload = Map.of("deviceId", deviceCode, "houseId", houseCode, "zoneId", "ZONE_A",
				"messageId", "msg-fresh-1-" + suffix, "measuredAt", freshTime.toString(), "sourceType", "SIMULATED",
				"readings",
				List.of(Map.of("metric", "TEMPERATURE", "value", 29.4, "unit", "CEL", "quality", "GOOD"),
						Map.of("metric", "HUMIDITY", "value", 66.5, "unit", "PERCENT", "quality", "GOOD"),
						Map.of("metric", "AIR_QUALITY", "value", 120, "unit", "INDEX", "quality", "GOOD")));

		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, "invalid-token")
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(validPayload)))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.error.code").value("UNAUTHENTICATED"));

		Map<String, Object> wrongHousePayload = Map.of("deviceId", deviceCode, "houseId", "NON_EXISTENT_HOUSE",
				"messageId", "msg-wrong-house-" + suffix, "measuredAt", freshTime.toString(), "sourceType", "SIMULATED",
				"readings", List.of(Map.of("metric", "TEMPERATURE", "value", 29.4, "unit", "CEL")));

		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(wrongHousePayload)))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

		// 3. Reject wrong unit & out-of-range value (400)
		Map<String, Object> wrongUnitPayload = Map.of("deviceId", deviceCode, "houseId", houseCode, "messageId",
				"msg-bad-unit-" + suffix, "measuredAt", freshTime.toString(), "sourceType", "SIMULATED", "readings",
				List.of(Map.of("metric", "TEMPERATURE", "value", 28.0, "unit", "PERCENT")));

		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(wrongUnitPayload)))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));

		Map<String, Object> outOfRangePayload = Map.of("deviceId", deviceCode, "houseId", houseCode, "messageId",
				"msg-bad-range-" + suffix, "measuredAt", freshTime.toString(), "sourceType", "SIMULATED", "readings",
				List.of(Map.of("metric", "HUMIDITY", "value", 150, "unit", "PERCENT")));

		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(outOfRangePayload)))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));

		// 4. Ingest valid telemetry -> storedCount = 3, device becomes ONLINE
		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(validPayload)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.accepted").value(true))
			.andExpect(jsonPath("$.data.storedCount").value(3));

		// Duplicate messageId -> accepted = false, storedCount = 0
		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(validPayload)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.accepted").value(false))
			.andExpect(jsonPath("$.data.storedCount").value(0))
			.andExpect(jsonPath("$.data.reason").value("DUPLICATE_MESSAGE_ID"));

		this.mockMvc
			.perform(get("/api/v1/devices/{deviceId}", deviceId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + bearerToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("ONLINE"))
			.andExpect(jsonPath("$.data.lastSeenAt").isNotEmpty());

		// 5. Out-of-order / stale telemetry (10 minutes older) is marked STALE and does
		// not overwrite newer latest sensor value
		Instant staleTime = freshTime.minus(10, ChronoUnit.MINUTES);
		Map<String, Object> stalePayload = Map.of("deviceId", deviceCode, "houseId", houseCode, "zoneId", "ZONE_A",
				"messageId", "msg-stale-1-" + suffix, "measuredAt", staleTime.toString(), "sourceType", "SIMULATED",
				"readings", List.of(Map.of("metric", "TEMPERATURE", "value", 22.0, "unit", "CEL")));

		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(stalePayload)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.accepted").value(true));

		MvcResult latestResult = this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/sensors/latest", houseId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + bearerToken))
			.andExpect(status().isOk())
			.andReturn();
		JsonNode latestSensors = readJson(latestResult).at("/data/sensors");
		assertThat(latestSensors).hasSize(3);
		for (JsonNode node : latestSensors) {
			if ("TEMPERATURE".equals(node.path("metric").asText())) {
				assertThat(node.path("value").asDouble()).isEqualTo(29.4);
				assertThat(node.path("qualityStatus").asText()).isEqualTo("GOOD");
			}
		}

		// House overview also populates latestSensors
		this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/overview", houseId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + bearerToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.latestSensors.length()").value(3));

		// Sensor history includes both fresh (GOOD) and older (STALE) TEMPERATURE
		// readings
		this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/sensors/history", houseId).param("metric", "TEMPERATURE")
				.param("zoneId", "ZONE_A")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.totalElements").value(2))
			.andExpect(jsonPath("$.data.content[0].qualityStatus").value("GOOD"))
			.andExpect(jsonPath("$.data.content[1].qualityStatus").value("STALE"));

		// 6. Command creation: AUTOMATIC blocked (422), MANUAL succeeds (201) +
		// idempotency + conflict protection
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceId}/commands", deviceId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken)
				.header("Idempotency-Key", "idem-auto-" + suffix)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("commandType", "TURN_ON", "sourceMode", "AUTOMATIC"))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		String commandKey = "idem-fan-speed-" + suffix;
		MvcResult cmdResult = this.mockMvc
			.perform(post("/api/v1/devices/{deviceId}/commands", deviceId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken)
				.header("Idempotency-Key", commandKey)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("commandType", "SET_SPEED", "desiredState",
						Map.of("speed", 80), "sourceMode", "MANUAL"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.status").value("PENDING"))
			.andReturn();
		String commandId = readJson(cmdResult).at("/data/commandId").asText();

		// Retry with same Idempotency-Key returns exact same commandId
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceId}/commands", deviceId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken)
				.header("Idempotency-Key", commandKey)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("commandType", "SET_SPEED", "desiredState",
						Map.of("speed", 80), "sourceMode", "MANUAL"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.commandId").value(commandId));

		// Conflicting command with different Idempotency-Key while PENDING -> 409
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceId}/commands", deviceId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken)
				.header("Idempotency-Key", "idem-conflict-" + suffix)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("commandType", "TURN_OFF", "sourceMode", "MANUAL"))))
			.andExpect(status().isConflict())
			.andExpect(jsonPath("$.error.code").value("RESOURCE_CONFLICT"));

		// 7. Device polls pending commands using deviceCode + X-Device-Token -> status
		// becomes SENT
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", deviceCode).header(DEVICE_TOKEN_HEADER,
					deviceToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1))
			.andExpect(jsonPath("$.data[0].commandId").value(commandId))
			.andExpect(jsonPath("$.data[0].commandType").value("SET_SPEED"))
			.andExpect(jsonPath("$.data[0].desiredState.speed").value(80));

		// 8. Device sends ACK -> status becomes ACKNOWLEDGED, unlocking next command
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", deviceCode, commandId)
				.header(DEVICE_TOKEN_HEADER, deviceToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("status", "ACKNOWLEDGED", "actualState",
						Map.of("fanOn", true, "speed", 80), "executedAt", Instant.now().toString()))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("ACKNOWLEDGED"));

		// Command history shows ACKNOWLEDGED and actualState
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceId}/commands", deviceId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + bearerToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.content[0].status").value("ACKNOWLEDGED"))
			.andExpect(jsonPath("$.data.content[0].actualState.speed").value(80));
	}

	private String obtainAdminToken(String fallbackUsername, String fallbackPassword) throws Exception {
		// If another test already created an admin user, create a fresh ADMIN user via
		// service
		MvcResult attempt = this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("username", fallbackUsername, "password", fallbackPassword))))
			.andReturn();
		if (attempt.getResponse().getStatus() == 200) {
			return readJson(attempt).at("/data/accessToken").asText();
		}
		String createdUsername = "iot_mgr_" + UUID.randomUUID().toString().substring(0, 6);
		String createdPassword = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new com.example.poultry.identity.dto.request.CreateUserRequest(createdUsername,
				createdUsername + "@smartpoultry.local", createdPassword, "IoT Admin", null,
				java.util.Set.of(com.example.poultry.identity.domain.RoleCode.ADMIN), null), null);
		MvcResult login = this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("username", createdUsername, "password", createdPassword))))
			.andExpect(status().isOk())
			.andReturn();
		return readJson(login).at("/data/accessToken").asText();
	}

	private String createFarm(String token, String code) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/farms").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("code", code, "name", "IoT Test Farm"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createHouse(String token, String farmId, String code) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/houses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("farmId", farmId, "code", code, "name", "IoT House", "capacity", 1500))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String registerGatewayDevice(String token, String houseId, String deviceCode) throws Exception {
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
		return this.objectMapper.readTree(result.getResponse().getContentAsString());
	}

}
