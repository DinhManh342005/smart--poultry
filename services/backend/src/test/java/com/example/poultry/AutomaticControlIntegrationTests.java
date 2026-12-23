package com.example.poultry;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.dto.request.CreateUserRequest;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AutomaticControlIntegrationTests {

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
	void givenHouseWithActivePolicyAndThresholds_whenAutomaticModeEvaluatesGoodBadStaleAndOffline_thenSafetyRulesEnforced()
			throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		String adminUser = "adm_auto_" + suffix.toLowerCase();
		String adminPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(adminUser, adminUser + "@smartpoultry.local", adminPass,
				"Auto Admin", null, Set.of(RoleCode.ADMIN), null), null);
		String adminToken = login(adminUser, adminPass);

		String mgrUser = "mgr_auto_" + suffix.toLowerCase();
		String mgrPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(mgrUser, mgrUser + "@smartpoultry.local", mgrPass,
				"Auto Manager", null, Set.of(RoleCode.FARM_MANAGER), null), null);
		String mgrToken = login(mgrUser, mgrPass);

		String farmId = createFarm(mgrToken, "FARM_AUTO_" + suffix);
		String houseCode = "HOUSE_AUTO_" + suffix;
		String houseId = createHouse(mgrToken, farmId, houseCode);

		String staffUser = "staff_auto_" + suffix.toLowerCase();
		String staffPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(staffUser, staffUser + "@smartpoultry.local", staffPass,
				"Auto Staff", null, Set.of(RoleCode.STAFF), Set.of(houseId)), null);
		String staffToken = login(staffUser, staffPass);

		// Configure house thresholds (DEC-016: configured per house, never hardcoded)
		this.mockMvc
			.perform(
					put("/api/v1/houses/{houseId}/thresholds", houseId)
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(this.objectMapper.writeValueAsString(List.of(Map.of("metric", "TEMPERATURE",
								"minNormal", 22.0, "maxNormal", 29.0, "minAttention", 19.0, "maxAttention", 32.0,
								"minCritical", 15.0, "maxCritical", 35.0, "unit", "CEL")))))
			.andExpect(status().isOk());

		String gwCode = "GW_AUTO_" + suffix;
		String gwId = registerDevice(mgrToken, houseId, gwCode, "GATEWAY");

		// 1. Enabling AUTOMATIC without an active control policy -> 422
		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-mode", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "AUTOMATIC"))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		// Inactive policy also rejected for AUTOMATIC -> 422
		MvcResult inactivePolicyRes = this.mockMvc
			.perform(post("/api/v1/houses/{houseId}/control-policies", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("name", "Draft Inactive Policy", "config",
						Map.of("hysteresisC", 1.0, "cooldownSeconds", 60), "safetyBounds",
						Map.of("minFanSpeed", 0, "maxFanSpeed", 85), "active", false))))
			.andExpect(status().isCreated())
			.andReturn();
		String inactivePolicyId = readJson(inactivePolicyRes).at("/data/id").asText();

		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-mode", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("mode", "AUTOMATIC", "policyId", inactivePolicyId))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		// Create active policy with hard maxFanSpeed=85, attentionFanSpeed=70,
		// criticalFanSpeed=100 (must clamp to 85), hysteresis=1.0, cooldown=60s
		MvcResult activePolicyRes = this.mockMvc
			.perform(post("/api/v1/houses/{houseId}/control-policies", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("name", "Safe Auto Ventilation", "config",
						Map.of("hysteresisC", 1.0, "cooldownSeconds", 60, "manualOverrideCooldownSeconds", 180,
								"attentionFanSpeed", 70, "criticalFanSpeed", 100, "normalFanSpeed", 0),
						"safetyBounds", Map.of("minFanSpeed", 0, "maxFanSpeed", 85), "active", true))))
			.andExpect(status().isCreated())
			.andReturn();
		String activePolicyId = readJson(activePolicyRes).at("/data/id").asText();

		// STAFF cannot enable AUTOMATIC (403)
		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-mode", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "AUTOMATIC"))))
			.andExpect(status().isForbidden());

		// FARM_MANAGER enables AUTOMATIC with active policy -> 200
		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-mode", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "AUTOMATIC"))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.mode").value("AUTOMATIC"))
			.andExpect(jsonPath("$.data.policyId").value(activePolicyId))
			.andExpect(jsonPath("$.data.enabled").value(true));

		// Cannot deactivate active policy while house is in AUTOMATIC mode -> 422
		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-policies/{policyId}", houseId, activePolicyId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("name", "Safe Auto Ventilation", "config", Map.of("hysteresisC", 1.0),
							"safetyBounds", Map.of("minFanSpeed", 0, "maxFanSpeed", 85), "active", false))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		// 2. BAD quality reading -> AUTOMATIC must BLOCK command, log decision +
		// CONTROL_FAILURE alert + audit
		Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
		ingestTelemetry(gwCode, houseCode, "auto-bad-" + suffix, now.minusSeconds(5), 38.0, "BAD");

		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		// 3. STALE reading (>5 min old) -> AUTOMATIC must BLOCK command
		ingestTelemetry(gwCode, houseCode, "auto-stale-" + suffix, now.minus(10, ChronoUnit.MINUTES), 38.0, "GOOD");

		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		// 4. Fresh GOOD overheat reading (36.5C > maxCritical 35.0C) -> AUTOMATIC
		// dispatches SET_SPEED clamped to maxFanSpeed=85
		ingestTelemetry(gwCode, houseCode, "auto-crit-" + suffix, now.minusSeconds(3), 36.5, "GOOD");

		MvcResult pendingRes = this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1))
			.andExpect(jsonPath("$.data[0].sourceMode").value("AUTOMATIC"))
			.andExpect(jsonPath("$.data[0].commandType").value("SET_SPEED"))
			.andExpect(jsonPath("$.data[0].desiredState.speed").value(85))
			.andReturn();
		String autoCmdId = readJson(pendingRes).at("/data/0/commandId").asText();

		// Device ACKs the AUTOMATIC command
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", gwCode, autoCmdId)
				.header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("status", "ACKNOWLEDGED", "actualState", Map.of("fanOn", true, "speed", 85)))))
			.andExpect(status().isOk());

		// 5. Cooldown protection: immediate cool reading within 60s cooldown must NOT
		// oscillate fan off immediately
		ingestTelemetry(gwCode, houseCode, "auto-cool-cooldown-" + suffix, now.minusSeconds(2), 26.0, "GOOD");
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		// 6. Update policy to cooldownSeconds=0 -> hysteresis recovery below (29.0 - 1.0
		// = 28.0C) turns fan OFF cleanly
		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-policies/{policyId}", houseId, activePolicyId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("name", "Safe Auto Ventilation Zero Cooldown", "config",
							Map.of("hysteresisC", 1.0, "cooldownSeconds", 0, "manualOverrideCooldownSeconds", 180,
									"attentionFanSpeed", 70, "criticalFanSpeed", 100, "normalFanSpeed", 0),
							"safetyBounds", Map.of("minFanSpeed", 0, "maxFanSpeed", 85), "active", true))))
			.andExpect(status().isOk());

		// 28.5C is inside hysteresis deadband (between 28.0 and 29.0) -> no command
		ingestTelemetry(gwCode, houseCode, "auto-deadband-" + suffix, now.minusSeconds(1), 28.5, "GOOD");
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		// 27.5C <= 28.0C -> hysteresis recovery issues TURN_OFF
		ingestTelemetry(gwCode, houseCode, "auto-recover-" + suffix, Instant.now().truncatedTo(ChronoUnit.SECONDS),
				27.5, "GOOD");
		MvcResult recoverRes = this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1))
			.andExpect(jsonPath("$.data[0].sourceMode").value("AUTOMATIC"))
			.andExpect(jsonPath("$.data[0].commandType").value("TURN_OFF"))
			.andReturn();
		String recoverCmdId = readJson(recoverRes).at("/data/0/commandId").asText();
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", gwCode, recoverCmdId)
				.header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("status", "ACKNOWLEDGED", "actualState", Map.of("fanOn", false, "speed", 0)))))
			.andExpect(status().isOk());

		// 6b. Manual override protection: operator sends MANUAL command -> subsequent
		// AUTOMATIC evaluation within manualOverrideCooldownSeconds is deferred
		MvcResult manualRes = this.mockMvc
			.perform(post("/api/v1/devices/{deviceId}/commands", gwId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.header("Idempotency-Key", "manual-ovr-" + suffix)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("commandType", "SET_SPEED", "desiredState",
						Map.of("speed", 40), "sourceMode", "MANUAL"))))
			.andExpect(status().isCreated())
			.andReturn();
		String manualCmdId = readJson(manualRes).at("/data/commandId").asText();
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", gwCode, manualCmdId)
				.header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("status", "ACKNOWLEDGED", "actualState", Map.of("fanOn", true, "speed", 40)))))
			.andExpect(status().isOk());

		ingestTelemetry(gwCode, houseCode, "auto-manual-ovr-" + suffix, Instant.now().truncatedTo(ChronoUnit.SECONDS),
				36.8, "GOOD");
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		// 7. Verify control_decisions, CONTROL_FAILURE alert, and audit_logs
		String decisionsRaw = this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/recommendations", houseId).param("limit", "20")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString(StandardCharsets.UTF_8);
		assertThat(decisionsRaw).contains("UNSAFE_SENSOR_QUALITY", "EXECUTED", "auto-critical-high-temperature",
				"auto-hysteresis-recovery", "COOLDOWN_ACTIVE", "MANUAL_OVERRIDE_ACTIVE");

		String alertsRaw = this.mockMvc
			.perform(get("/api/v1/alerts").param("houseId", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString(StandardCharsets.UTF_8);
		assertThat(alertsRaw).contains("CONTROL_FAILURE", "UNSAFE_SENSOR_QUALITY");

		String auditsRaw = this.mockMvc
			.perform(get("/api/v1/admin/audit-logs").param("size", "50")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString(StandardCharsets.UTF_8);
		assertThat(auditsRaw).contains("CONTROL_MODE_CHANGE_BLOCKED", "CONTROL_MODE_UPDATED",
				"AUTOMATIC_CONTROL_BLOCKED", "AUTOMATIC_CONTROL_EXECUTED", "DEVICE_COMMAND_CREATED");

		// 8. Offline actuator check: separate sensor reports GOOD overheat while fan
		// actuator is OFFLINE -> blocked + alert
		String house2Code = "HOUSE_OFF_" + suffix;
		String house2Id = createHouse(mgrToken, farmId, house2Code);
		this.mockMvc
			.perform(
					put("/api/v1/houses/{houseId}/thresholds", house2Id)
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(this.objectMapper.writeValueAsString(List.of(Map.of("metric", "TEMPERATURE",
								"minNormal", 22.0, "maxNormal", 29.0, "minAttention", 19.0, "maxAttention", 32.0,
								"minCritical", 15.0, "maxCritical", 35.0, "unit", "CEL")))))
			.andExpect(status().isOk());

		String sensorCode = "SENS_OFF_" + suffix;
		registerDevice(mgrToken, house2Id, sensorCode, "SENSOR_TEMP_HUM");
		String fanCode = "FAN_OFF_" + suffix;
		String fanId = registerDevice(mgrToken, house2Id, fanCode, "ACTUATOR_FAN");
		this.mockMvc
			.perform(patch("/api/v1/devices/{deviceId}", fanId).header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("status", "OFFLINE"))))
			.andExpect(status().isOk());

		this.mockMvc
			.perform(post("/api/v1/houses/{houseId}/control-policies", house2Id)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("name", "House2 Auto", "config", Map.of("cooldownSeconds", 0),
							"safetyBounds", Map.of("minFanSpeed", 0, "maxFanSpeed", 100), "active", true))))
			.andExpect(status().isCreated());
		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-mode", house2Id)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "AUTOMATIC"))))
			.andExpect(status().isOk());

		ingestTelemetry(sensorCode, house2Code, "auto-off-" + suffix, Instant.now().truncatedTo(ChronoUnit.SECONDS),
				37.0, "GOOD");

		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands", fanId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.totalElements").value(0));

		String house2Decisions = this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/recommendations", house2Id).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString(StandardCharsets.UTF_8);
		assertThat(house2Decisions).contains("DEVICE_OFFLINE");
	}

	@Test
	void givenHouseWithGatewayFanAndHeater_whenColdAndHotTelemetryArrive_thenBidirectionalThermalInterlockEnforced()
			throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		String mgrUser = "mgr_htr_" + suffix.toLowerCase();
		String mgrPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(mgrUser, mgrUser + "@smartpoultry.local", mgrPass,
				"Heater Manager", null, Set.of(RoleCode.FARM_MANAGER), null), null);
		String mgrToken = login(mgrUser, mgrPass);

		String farmId = createFarm(mgrToken, "FARM_HTR_" + suffix);
		String houseCode = "HOUSE_HTR_" + suffix;
		String houseId = createHouse(mgrToken, farmId, houseCode);

		this.mockMvc
			.perform(
					put("/api/v1/houses/{houseId}/thresholds", houseId)
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(this.objectMapper.writeValueAsString(List.of(Map.of("metric", "TEMPERATURE",
								"minNormal", 20.0, "maxNormal", 30.0, "minAttention", 18.0, "maxAttention", 33.0,
								"minCritical", 15.0, "maxCritical", 37.0, "unit", "CEL")))))
			.andExpect(status().isOk());

		String gwCode = "GW_HTR_" + suffix;
		String heaterCode = "HEATER_" + suffix;
		registerDevice(mgrToken, houseId, gwCode, "GATEWAY");
		registerDevice(mgrToken, houseId, heaterCode, "ACTUATOR_HEATER");

		// Heater polls once so it is marked ONLINE with fresh lastSeenAt
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", heaterCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		this.mockMvc.perform(post("/api/v1/houses/{houseId}/control-policies", houseId)
			.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
			.contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(Map.of("name", "Bidirectional Climate Policy", "config",
					Map.of("hysteresisC", 1.0, "cooldownSeconds", 0, "manualOverrideCooldownSeconds", 0,
							"attentionFanSpeed", 75, "criticalFanSpeed", 100, "normalFanSpeed", 0),
					"safetyBounds", Map.of("minFanSpeed", 0, "maxFanSpeed", 85), "active", true))))
			.andExpect(status().isCreated());

		this.mockMvc
			.perform(put("/api/v1/houses/{houseId}/control-mode", houseId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "AUTOMATIC"))))
			.andExpect(status().isOk());

		// 1. BAD cold reading (12C, BAD) -> BOTH fan and heater must be blocked
		Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
		ingestTelemetry(gwCode, houseCode, "htr-bad-" + suffix, now.minusSeconds(5), 12.0, "BAD");
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", heaterCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		// 2. Cold reading (16.5C < minAttention 18.0C) -> heater turns ON, fan steps
		// down/stays OFF
		ingestTelemetry(gwCode, houseCode, "htr-cold-" + suffix, now.minusSeconds(4), 16.5, "GOOD");
		MvcResult heaterOnRes = this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", heaterCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1))
			.andExpect(jsonPath("$.data[0].sourceMode").value("AUTOMATIC"))
			.andExpect(jsonPath("$.data[0].commandType").value("TURN_ON"))
			.andExpect(jsonPath("$.data[0].desiredState.targetC").value(20.0))
			.andReturn();
		String heaterOnCmdId = readJson(heaterOnRes).at("/data/0/commandId").asText();
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", heaterCode, heaterOnCmdId)
				.header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("status", "ACKNOWLEDGED", "actualState", Map.of("heaterOn", true, "targetC", 20.0)))))
			.andExpect(status().isOk());

		// 2b. Multi-zone stability: ZONE_B reporting 24.0C while ZONE_A is still cold
		// (16.5C) must NOT turn heater OFF!
		ingestTelemetryForZone(gwCode, houseCode, "ZONE_B", "htr-zoneb-warm-" + suffix, now.minusSeconds(3), 24.0,
				"GOOD");
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", heaterCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		// 3. Hysteresis deadband (20.5C < minNormal 20.0 + hysteresis 1.0 = 21.0) ->
		// heater stays ON (no oscillation)
		ingestTelemetry(gwCode, houseCode, "htr-deadband-" + suffix, now.minusSeconds(3), 20.5, "GOOD");
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", heaterCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(0));

		// 4. Warm recovery (22.0C >= 21.0C) -> heater turns OFF cleanly
		ingestTelemetry(gwCode, houseCode, "htr-warm-" + suffix, now.minusSeconds(2), 22.0, "GOOD");
		MvcResult heaterOffRes = this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", heaterCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1))
			.andExpect(jsonPath("$.data[0].commandType").value("TURN_OFF"))
			.andReturn();
		String heaterOffCmdId = readJson(heaterOffRes).at("/data/0/commandId").asText();
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", heaterCode, heaterOffCmdId)
				.header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("status", "ACKNOWLEDGED", "actualState", Map.of("heaterOn", false)))))
			.andExpect(status().isOk());

		// 5. Thermal interlock: manually turn heater ON, then send overheat 36.0C -> fan
		// speeds up AND heater forced OFF
		this.mockMvc
			.perform(
					post("/api/v1/devices/{deviceCode}/commands", heaterCode)
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(this.objectMapper.writeValueAsString(Map.of("commandType", "SET_TARGET",
								"desiredState", Map.of("power", "ON", "targetC", 30.0), "sourceMode", "MANUAL",
								"idempotencyKey", "manual-htr-" + suffix))))
			.andExpect(status().isCreated());
		MvcResult manualPending = this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", heaterCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andReturn();
		String manualCmdId = readJson(manualPending).at("/data/0/commandId").asText();
		this.mockMvc
			.perform(post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", heaterCode, manualCmdId)
				.header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("status", "ACKNOWLEDGED", "actualState", Map.of("heaterOn", true, "targetC", 30.0)))))
			.andExpect(status().isOk());

		// Also acknowledge any earlier low-temp fan command before overheat check
		MvcResult priorFanCmds = this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andReturn();
		JsonNode priorFanArr = readJson(priorFanCmds).at("/data");
		for (JsonNode c : priorFanArr) {
			this.mockMvc.perform(
					post("/api/v1/devices/{deviceCode}/commands/{commandId}/ack", gwCode, c.at("/commandId").asText())
						.header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
						.contentType(MediaType.APPLICATION_JSON)
						.content(this.objectMapper.writeValueAsString(
								Map.of("status", "ACKNOWLEDGED", "actualState", Map.of("fanOn", false, "speed", 0)))))
				.andExpect(status().isOk());
		}

		ingestTelemetry(gwCode, houseCode, "htr-overheat-" + suffix, Instant.now().truncatedTo(ChronoUnit.SECONDS),
				36.0, "GOOD");

		// Fan receives SET_SPEED 75% (not misrouted to heater!)
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", gwCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1))
			.andExpect(jsonPath("$.data[0].commandType").value("SET_SPEED"))
			.andExpect(jsonPath("$.data[0].desiredState.speed").value(75));

		// Heater forced OFF by thermal safety interlock!
		this.mockMvc
			.perform(get("/api/v1/devices/{deviceCode}/commands/pending", heaterCode).header(DEVICE_TOKEN_HEADER,
					this.iotProperties.sharedDeviceToken()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1))
			.andExpect(jsonPath("$.data[0].commandType").value("TURN_OFF"));
	}

	private void ingestTelemetry(String deviceCode, String houseCode, String messageId, Instant measuredAt,
			double tempValue, String quality) throws Exception {
		ingestTelemetryForZone(deviceCode, houseCode, "ZONE_A", messageId, measuredAt, tempValue, quality);
	}

	private void ingestTelemetryForZone(String deviceCode, String houseCode, String zoneId, String messageId,
			Instant measuredAt, double tempValue, String quality) throws Exception {
		Map<String, Object> payload = Map.of("deviceId", deviceCode, "houseId", houseCode, "zoneId", zoneId,
				"messageId", messageId, "measuredAt", measuredAt.toString(), "sourceType", "SIMULATED", "readings",
				List.of(Map.of("metric", "TEMPERATURE", "value", tempValue, "unit", "CEL", "quality", quality)));
		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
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
				.content(this.objectMapper.writeValueAsString(Map.of("code", code, "name", "Auto Farm"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createHouse(String token, String farmId, String code) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/houses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("farmId", farmId, "code", code, "name", "House " + code, "capacity", 1000))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String registerDevice(String token, String houseId, String deviceCode, String deviceType) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/devices").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "deviceCode", deviceCode,
						"deviceType", deviceType, "protocol", "HTTP"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private JsonNode readJson(MvcResult result) throws Exception {
		return this.objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
	}

}
