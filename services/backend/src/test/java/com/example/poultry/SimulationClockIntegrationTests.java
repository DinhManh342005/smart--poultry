package com.example.poultry;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.dto.request.CreateUserRequest;
import com.example.poultry.identity.service.IdentityService;
import com.example.poultry.iot.config.IotProperties;
import com.example.poultry.simulation.service.SimulationClockService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class SimulationClockIntegrationTests {

	private static final String DEVICE_TOKEN_HEADER = "X-Device-Token";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private IdentityService identityService;

	@Autowired
	private IotProperties iotProperties;

	@Autowired
	private SimulationClockService simulationClockService;

	@AfterEach
	void resetClock() {
		this.simulationClockService.resetToRealtime();
	}

	@Test
	void givenSimulationClockApi_whenAdvancingTimeAndGeneratingData_thenFlockAgeAdvancesAndRecordsTaggedSimulated()
			throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		String adminUser = "adm_clk_" + suffix.toLowerCase();
		String adminPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(adminUser, adminUser + "@smartpoultry.local", adminPass,
				"Clock Admin", null, Set.of(RoleCode.ADMIN), null), null);
		String adminToken = login(adminUser, adminPass);

		String mgrUser = "mgr_clk_" + suffix.toLowerCase();
		String mgrPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(mgrUser, mgrUser + "@smartpoultry.local", mgrPass,
				"Clock Manager", null, Set.of(RoleCode.FARM_MANAGER), null), null);
		String mgrToken = login(mgrUser, mgrPass);

		String farmId = createFarm(mgrToken, "FARM_CLK_" + suffix);
		String houseCode = "HOUSE_CLK_" + suffix;
		String houseId = createHouse(mgrToken, farmId, houseCode);

		String staffUser = "staff_clk_" + suffix.toLowerCase();
		String staffPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(staffUser, staffUser + "@smartpoultry.local", staffPass,
				"Clock Staff", null, Set.of(RoleCode.STAFF), Set.of(houseId)), null);
		String staffToken = login(staffUser, staffPass);

		// 1. Default mode is REALTIME; GET is readable even without JWT (for IoT
		// simulator sync)
		this.mockMvc.perform(get("/api/v1/simulation/clock"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.mode").value("REALTIME"))
			.andExpect(jsonPath("$.data.simulated").value(false))
			.andExpect(jsonPath("$.data.speedMultiplier").value(1.0));

		// STAFF cannot modify simulation clock (403)
		this.mockMvc
			.perform(put("/api/v1/simulation/clock").header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "SIMULATED", "advanceDays", 10))))
			.andExpect(status().isForbidden());

		// 2. Create flock starting today (day 0 -> BROODING) & register gateway
		LocalDate startDate = LocalDate.now(ZoneOffset.UTC);
		String flockId = createFlock(mgrToken, houseId, "FLK_CLK_" + suffix, startDate);
		String devCode = "GW_CLK_" + suffix;
		registerDevice(mgrToken, houseId, devCode);

		this.mockMvc
			.perform(get("/api/v1/flocks/{flockId}", flockId).header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.ageInDays").value(0))
			.andExpect(jsonPath("$.data.developmentStage").value("BROODING"));

		// 3. Switch clock to SIMULATED (+20 days, frozen speedMultiplier=0.0) -> flock
		// advances to 20 days (GROWING)
		LocalDate simDay20 = startDate.plusDays(20);
		MvcResult simRes = this.mockMvc
			.perform(put("/api/v1/simulation/clock").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("mode", "SIMULATED", "simulationDate", simDay20.toString(), "speedMultiplier", 0.0))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.mode").value("SIMULATED"))
			.andExpect(jsonPath("$.data.simulated").value(true))
			.andExpect(jsonPath("$.data.sourceType").value("SIMULATED"))
			.andExpect(jsonPath("$.data.simulationDate").value(simDay20.toString()))
			.andReturn();
		Instant simInstant = Instant.parse(readJson(simRes).at("/data/currentTime").asText());

		this.mockMvc
			.perform(get("/api/v1/flocks/{flockId}", flockId).header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.ageInDays").value(20))
			.andExpect(jsonPath("$.data.developmentStage").value("GROWING"));

		// 4. Advance +15 more days (day 35 -> FINISHING)
		this.mockMvc
			.perform(put("/api/v1/simulation/clock").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "SIMULATED", "advanceDays", 15))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.simulationDate").value(startDate.plusDays(35).toString()));

		this.mockMvc
			.perform(get("/api/v1/flocks/{flockId}", flockId).header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.ageInDays").value(35))
			.andExpect(jsonPath("$.data.developmentStage").value("FINISHING"));

		// 5. Data created under SIMULATED clock is ALWAYS labeled SIMULATED (DEC-011)
		// Reset to day 20 exact timestamp for telemetry sync check
		this.mockMvc
			.perform(put("/api/v1/simulation/clock").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("mode", "SIMULATED", "simulatedAt", simInstant.toString(), "speedMultiplier", 0.0))))
			.andExpect(status().isOk());

		// Telemetry synced to simInstant passes freshness check and is forced to
		// SIMULATED even if caller sent REAL_OBSERVATION
		Map<String, Object> simTelPayload = Map.of("deviceId", devCode, "houseId", houseCode, "zoneId", "ZONE_A",
				"messageId", "msg-simclk-" + suffix, "measuredAt", simInstant.minusSeconds(10).toString(), "sourceType",
				"REAL_OBSERVATION", "readings",
				List.of(Map.of("metric", "TEMPERATURE", "value", 26.4, "unit", "CEL", "quality", "GOOD")));
		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(simTelPayload)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.accepted").value(true));

		this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/sensors/latest", houseId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.sensors[0].qualityStatus").value("GOOD"))
			.andExpect(jsonPath("$.data.sensors[0].sourceType").value("SIMULATED"));

		// Feed record created under SIMULATED clock is forced to SIMULATED
		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/feed-records", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("recordDate", simDay20.toString(), "amount", 55.0,
						"unit", "KG", "sourceType", "REAL_OBSERVATION"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.sourceType").value("SIMULATED"));

		// Daily record created under SIMULATED clock is forced to SIMULATED
		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/daily-records", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("recordDate", simDay20.toString(), "currentCount",
						495, "mortalityCount", 5, "sourceType", "REAL_OBSERVATION"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.ageInDays").value(20))
			.andExpect(jsonPath("$.data.sourceType").value("SIMULATED"));

		// 6. Switch back to REALTIME -> age returns to 0 & audit log recorded clock
		// updates
		this.mockMvc
			.perform(put("/api/v1/simulation/clock").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("mode", "REALTIME"))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.mode").value("REALTIME"))
			.andExpect(jsonPath("$.data.simulated").value(false));

		this.mockMvc
			.perform(get("/api/v1/flocks/{flockId}", flockId).header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.ageInDays").value(0));

		String auditsRaw = this.mockMvc
			.perform(get("/api/v1/admin/audit-logs").param("action", "SIMULATION_CLOCK_UPDATED")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString(StandardCharsets.UTF_8);
		assertThat(auditsRaw).contains("SIMULATION_CLOCK_UPDATED");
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
				.content(this.objectMapper.writeValueAsString(Map.of("code", code, "name", "Clock Farm"))))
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

	private String createFlock(String token, String houseId, String code, LocalDate startDate) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("houseId", houseId, "code", code, "breedType", "ROSS_308", "startDate",
							startDate.toString(), "initialCount", 500, "sourceType", "REAL_OBSERVATION"))))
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
