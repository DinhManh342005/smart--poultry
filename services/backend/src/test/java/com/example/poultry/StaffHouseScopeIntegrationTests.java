package com.example.poultry;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.example.poultry.alert.domain.AlertSeverity;
import com.example.poultry.alert.domain.AlertType;
import com.example.poultry.alert.service.AlertPublisher;
import com.example.poultry.alert.service.AlertPublisher.AlertDraft;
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
import org.springframework.mock.web.MockMultipartFile;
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
class StaffHouseScopeIntegrationTests {

	private static final String DEVICE_TOKEN_HEADER = "X-Device-Token";

	private static final byte[] ONE_PIXEL_PNG = Base64.getDecoder()
		.decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private IdentityService identityService;

	@Autowired
	private IotProperties iotProperties;

	@Autowired
	private AlertPublisher alertPublisher;

	@Test
	void givenStaffAssignedOnlyToHouseA_whenAccessingHouseAAndHouseB_thenHouseAAllowedAndHouseBForbidden()
			throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();

		String adminUser = "adm_sc_" + suffix.toLowerCase();
		String adminPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(adminUser, adminUser + "@smartpoultry.local", adminPass,
				"Scope Admin", null, Set.of(RoleCode.ADMIN), null), null);
		String adminToken = login(adminUser, adminPass);

		String mgrUser = "mgr_sc_" + suffix.toLowerCase();
		String mgrPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(mgrUser, mgrUser + "@smartpoultry.local", mgrPass,
				"Scope Manager", null, Set.of(RoleCode.FARM_MANAGER), null), null);
		String mgrToken = login(mgrUser, mgrPass);

		// Setup Farm + House A + House B + Flocks + Devices + Telemetry + Alerts + Media
		String farmId = createFarm(mgrToken, "FARM_SC_" + suffix);
		String houseACode = "HA_SC_" + suffix;
		String houseBCode = "HB_SC_" + suffix;
		String houseAId = createHouse(mgrToken, farmId, houseACode);
		String houseBId = createHouse(mgrToken, farmId, houseBCode);

		String flockAId = createFlock(mgrToken, houseAId, "FA_SC_" + suffix);
		String flockBId = createFlock(mgrToken, houseBId, "FB_SC_" + suffix);

		String devACode = "DEVA_SC_" + suffix;
		String devBCode = "DEVB_SC_" + suffix;
		String devAId = registerDevice(mgrToken, houseAId, devACode);
		String devBId = registerDevice(mgrToken, houseBId, devBCode);

		Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
		ingestTelemetry(devACode, houseACode, "msg-sc-a-" + suffix, now.minusSeconds(20), 27.5);
		ingestTelemetry(devBCode, houseBCode, "msg-sc-b-" + suffix, now.minusSeconds(20), 31.2);

		String alertAId = this.alertPublisher
			.publishOrDeduplicate(new AlertDraft(AlertType.THRESHOLD_EXCEEDED, AlertSeverity.WARNING, houseAId,
					flockAId, devAId, "House A Alert", "Scope test alert A", Map.of(), "SCOPE_A:" + suffix))
			.id();
		String alertBId = this.alertPublisher
			.publishOrDeduplicate(new AlertDraft(AlertType.THRESHOLD_EXCEEDED, AlertSeverity.CRITICAL, houseBId,
					flockBId, devBId, "House B Alert", "Scope test alert B", Map.of(), "SCOPE_B:" + suffix))
			.id();

		String mediaAId = uploadMedia(mgrToken, houseAId, "house_a.png");
		String mediaBId = uploadMedia(mgrToken, houseBId, "house_b.png");

		// Create STAFF assigned ONLY to House A, and unassigned STAFF with zero houses
		String staffUser = "staff_sc_" + suffix.toLowerCase();
		String staffPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(staffUser, staffUser + "@smartpoultry.local", staffPass,
				"House A Staff", null, Set.of(RoleCode.STAFF), Set.of(houseAId)), null);
		String staffToken = login(staffUser, staffPass);

		String unassignedStaff = "staff0_sc_" + suffix.toLowerCase();
		String unassignedPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(unassignedStaff, unassignedStaff + "@smartpoultry.local",
				unassignedPass, "Unassigned Staff", null, Set.of(RoleCode.STAFF), Set.of()), null);
		String unassignedToken = login(unassignedStaff, unassignedPass);

		// 1. ADMIN & FARM_MANAGER can access BOTH House A and House B
		this.mockMvc
			.perform(
					get("/api/v1/houses/{houseId}", houseBId).header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
			.andExpect(status().isOk());
		this.mockMvc
			.perform(get("/api/v1/houses/{houseId}", houseBId).header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk());

		// 2. STAFF assigned to House A can read & operate on House A
		this.mockMvc
			.perform(
					get("/api/v1/houses/{houseId}", houseAId).header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.id").value(houseAId));

		this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/sensors/latest", houseAId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + staffToken))
			.andExpect(status().isOk());

		this.mockMvc
			.perform(
					get("/api/v1/flocks/{flockId}", flockAId).header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk());

		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/feed-records", flockAId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("recordDate", LocalDate.now(ZoneOffset.UTC).toString(), "amount", 12.5, "unit", "KG"))))
			.andExpect(status().isCreated());

		this.mockMvc
			.perform(post("/api/v1/alerts/{alertId}/acknowledge", alertAId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + staffToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("ACKNOWLEDGED"));

		this.mockMvc
			.perform(get("/api/v1/media/{mediaId}", mediaAId).header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk());

		this.mockMvc
			.perform(get("/api/v1/reports/houses/{houseId}/environment", houseAId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + staffToken))
			.andExpect(status().isOk());

		// Even on assigned House A, STAFF cannot issue actuator commands or change
		// control mode (reserved for ADMIN / FARM_MANAGER)
		assertForbidden(put("/api/v1/houses/{houseId}/control-mode", houseAId).contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(Map.of("mode", "AI_ASSISTED"))), staffToken);
		assertForbidden(post("/api/v1/devices/{deviceId}/commands", devAId)
			.header("Idempotency-Key", "staff-cmd-" + suffix)
			.contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(Map.of("commandType", "TURN_ON", "sourceMode", "MANUAL"))),
				staffToken);

		// 3. STAFF receives 403 FORBIDDEN on ALL House B resources (read and write)
		assertForbidden(get("/api/v1/houses/{houseId}", houseBId), staffToken);
		assertForbidden(get("/api/v1/houses/{houseId}/overview", houseBId), staffToken);
		assertForbidden(get("/api/v1/houses/{houseId}/thresholds", houseBId), staffToken);
		assertForbidden(get("/api/v1/houses/{houseId}/sensors/latest", houseBId), staffToken);
		assertForbidden(get("/api/v1/houses/{houseId}/sensors/history", houseBId), staffToken);
		assertForbidden(get("/api/v1/houses/{houseId}/control-mode", houseBId), staffToken);
		assertForbidden(get("/api/v1/houses/{houseId}/control-policies", houseBId), staffToken);
		assertForbidden(get("/api/v1/houses/{houseId}/recommendations", houseBId), staffToken);

		assertForbidden(get("/api/v1/flocks").param("houseId", houseBId), staffToken);
		assertForbidden(get("/api/v1/flocks/{flockId}", flockBId), staffToken);
		assertForbidden(get("/api/v1/flocks/{flockId}/daily-records", flockBId), staffToken);
		assertForbidden(post("/api/v1/flocks/{flockId}/feed-records", flockBId).contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(
					Map.of("recordDate", LocalDate.now(ZoneOffset.UTC).toString(), "amount", 10.0, "unit", "KG"))),
				staffToken);
		assertForbidden(get("/api/v1/flocks/{flockId}/feed-records", flockBId), staffToken);

		assertForbidden(get("/api/v1/devices").param("houseId", houseBId), staffToken);
		assertForbidden(get("/api/v1/devices/{deviceId}", devBId), staffToken);
		assertForbidden(get("/api/v1/devices/{deviceId}/commands", devBId), staffToken);

		assertForbidden(get("/api/v1/alerts").param("houseId", houseBId), staffToken);
		assertForbidden(get("/api/v1/alerts/{alertId}", alertBId), staffToken);
		assertForbidden(post("/api/v1/alerts/{alertId}/acknowledge", alertBId), staffToken);

		assertForbidden(get("/api/v1/media").param("houseId", houseBId), staffToken);
		assertForbidden(get("/api/v1/media/{mediaId}", mediaBId), staffToken);
		assertForbidden(get("/api/v1/media/{mediaId}/content", mediaBId), staffToken);
		assertForbidden(
				post("/api/v1/media/upload-ticket").contentType(MediaType.APPLICATION_JSON)
					.content(this.objectMapper.writeValueAsString(Map.of("originalFilename", "blocked.png",
							"contentType", "image/png", "fileSize", ONE_PIXEL_PNG.length, "houseId", houseBId))),
				staffToken);
		assertForbidden(post("/api/v1/media/{mediaId}/analysis-jobs", mediaBId).contentType(MediaType.APPLICATION_JSON)
			.content("{\"taskType\":\"DETECTION\"}"), staffToken);
		assertForbidden(post("/api/v1/ai/risk-evaluation").contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseBId))), staffToken);

		assertForbidden(get("/api/v1/reports/flocks/{flockId}", flockBId), staffToken);
		assertForbidden(get("/api/v1/reports/houses/{houseId}/environment", houseBId), staffToken);
		assertForbidden(get("/api/v1/reports/control-history").param("houseId", houseBId), staffToken);

		// 4. List endpoints return ONLY House A items (zero leakage of House B)
		String housesListBody = this.mockMvc
			.perform(get("/api/v1/houses").param("size", "100")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(housesListBody).contains(houseAId).doesNotContain(houseBId);

		String flocksListBody = this.mockMvc
			.perform(get("/api/v1/flocks").param("size", "100")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(flocksListBody).contains(flockAId).doesNotContain(flockBId);

		String devicesListBody = this.mockMvc
			.perform(get("/api/v1/devices").param("size", "100")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(devicesListBody).contains(devAId).doesNotContain(devBId);

		String alertsListBody = this.mockMvc
			.perform(get("/api/v1/alerts").param("size", "100")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(alertsListBody).contains(alertAId).doesNotContain(alertBId);

		String mediaListBody = this.mockMvc
			.perform(
					get("/api/v1/media").param("size", "100").header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(mediaListBody).contains(mediaAId).doesNotContain(mediaBId);

		String dashboardBody = this.mockMvc
			.perform(get("/api/v1/dashboard/summary").header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		assertThat(dashboardBody).contains(houseAId).doesNotContain(houseBId);

		// 5. Unassigned STAFF gets empty lists and 403 on House A
		assertForbidden(get("/api/v1/houses/{houseId}", houseAId), unassignedToken);
		this.mockMvc.perform(get("/api/v1/houses").header(HttpHeaders.AUTHORIZATION, "Bearer " + unassignedToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.totalElements").value(0));
		this.mockMvc.perform(get("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + unassignedToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.totalElements").value(0));
		this.mockMvc.perform(get("/api/v1/alerts").header(HttpHeaders.AUTHORIZATION, "Bearer " + unassignedToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.totalElements").value(0));
	}

	private void assertForbidden(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder req,
			String token) throws Exception {
		this.mockMvc.perform(req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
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
				.content(this.objectMapper.writeValueAsString(Map.of("code", code, "name", "Scope Test Farm"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createHouse(String token, String farmId, String code) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/houses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("farmId", farmId, "code", code, "name", "House " + code, "capacity", 1200))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createFlock(String token, String houseId, String code) throws Exception {
		LocalDate start = LocalDate.now(ZoneOffset.UTC).minusDays(5);
		MvcResult res = this.mockMvc.perform(post("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
			.contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "code", code, "breedType",
					"ROSS_308", "startDate", start.toString(), "initialCount", 500, "sourceType", "REAL_OBSERVATION"))))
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

	private void ingestTelemetry(String deviceCode, String houseCode, String messageId, Instant measuredAt,
			double tempValue) throws Exception {
		Map<String, Object> payload = Map.of("deviceId", deviceCode, "houseId", houseCode, "zoneId", "ZONE_A",
				"messageId", messageId, "measuredAt", measuredAt.toString(), "sourceType", "SIMULATED", "readings",
				List.of(Map.of("metric", "TEMPERATURE", "value", tempValue, "unit", "CEL", "quality", "GOOD")));
		this.mockMvc
			.perform(post("/api/v1/iot/telemetry").header(DEVICE_TOKEN_HEADER, this.iotProperties.sharedDeviceToken())
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(payload)))
			.andExpect(status().isOk());
	}

	private String uploadMedia(String token, String houseId, String filename) throws Exception {
		MockMultipartFile file = new MockMultipartFile("file", filename, "image/png", ONE_PIXEL_PNG);
		MvcResult res = this.mockMvc
			.perform(multipart("/api/v1/media").file(file)
				.param("houseId", houseId)
				.param("sourceType", "SIMULATED")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private JsonNode readJson(MvcResult result) throws Exception {
		return this.objectMapper.readTree(result.getResponse().getContentAsString());
	}

}
