package com.example.poultry;

import java.util.Map;
import java.util.UUID;

import com.example.poultry.identity.service.IdentityService;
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
class IdentityAndFarmIntegrationTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private IdentityService identityService;

	@Test
	void givenPublicAndProtectedEndpoints_whenCalledWithoutToken_thenHealthAllowsAndProfileRejects() throws Exception {
		this.mockMvc.perform(get("/api/v1/health"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.success").value(true))
			.andExpect(jsonPath("$.data.status").value("UP"));

		this.mockMvc.perform(get("/api/v1/users/me"))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.success").value(false))
			.andExpect(jsonPath("$.error.code").value("UNAUTHENTICATED"));
	}

	@Test
	void givenBootstrappedAdmin_whenLoginCreateStaffFarmHouseThresholdAndDevice_thenEndToEndFlowSucceeds()
			throws Exception {
		String adminUsername = "admin_it_" + UUID.randomUUID().toString().substring(0, 6);
		String adminPassword = "Admin-" + UUID.randomUUID();
		this.identityService.ensureBootstrapAdmin(adminUsername, adminUsername + "@smartpoultry.local", adminPassword);
		MvcResult bootstrapCheck = this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("username", adminUsername, "password", adminPassword))))
			.andReturn();
		if (bootstrapCheck.getResponse().getStatus() != 200) {
			this.identityService.createUser(new com.example.poultry.identity.dto.request.CreateUserRequest(
					adminUsername, adminUsername + "@smartpoultry.local", adminPassword, "System Administrator", null,
					java.util.Set.of(com.example.poultry.identity.domain.RoleCode.ADMIN), null), null);
		}

		// 1. Wrong password returns 401
		this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("username", adminUsername, "password", "wrong-pw"))))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.error.code").value("UNAUTHENTICATED"));

		// 2. Valid admin login returns JWT
		String adminToken = loginAndExtractToken(adminUsername, adminPassword);
		assertThat(adminToken).isNotBlank();

		// 3. Profile read & update
		this.mockMvc.perform(get("/api/v1/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.username").value(adminUsername))
			.andExpect(jsonPath("$.data.roles[0]").value("ADMIN"));

		this.mockMvc
			.perform(patch("/api/v1/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("fullName", "Admin Updated"))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.fullName").value("Admin Updated"));

		// 4. Create Farm & reject duplicate code
		String farmCode = "FARM_" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		String farmName = "Demo Broiler Farm " + farmCode;
		MvcResult farmResult = this.mockMvc
			.perform(post("/api/v1/farms").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("code", farmCode, "name", farmName, "address", "Ha Noi"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.code").value(farmCode))
			.andReturn();
		String farmId = readJson(farmResult).at("/data/id").asText();

		this.mockMvc
			.perform(post("/api/v1/farms").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("code", farmCode, "name", "Duplicate Farm"))))
			.andExpect(status().isConflict())
			.andExpect(jsonPath("$.error.code").value("RESOURCE_CONFLICT"));

		// 5. Create House
		MvcResult houseResult = this.mockMvc
			.perform(post("/api/v1/houses").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("farmId", farmId, "code", "HOUSE_01", "name", "Broiler House 01", "capacity", 2000))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.code").value("HOUSE_01"))
			.andReturn();
		String houseId = readJson(houseResult).at("/data/id").asText();

		// 6. Configure per-house threshold
		String thresholdPayload = """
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
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(thresholdPayload))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data[0].metric").value("TEMPERATURE"))
			.andExpect(jsonPath("$.data[0].unit").value("CEL"));

		// 7. Register IoT Device (ESP32_POULTRY_01) linked to house
		String deviceCode = "ESP32_" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		this.mockMvc
			.perform(
					post("/api/v1/devices").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "zoneId", "ZONE_A",
								"deviceCode", deviceCode, "deviceType", "GATEWAY", "protocol", "HTTP", "configuration",
								Map.of("samplingIntervalMs", 10000)))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.deviceCode").value(deviceCode))
			.andExpect(jsonPath("$.data.houseId").value(houseId))
			.andExpect(jsonPath("$.data.zoneId").value("ZONE_A"));

		// 8. House overview reflects 1 registered device
		this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/overview", houseId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + adminToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.deviceCount").value(1))
			.andExpect(jsonPath("$.data.flockCount").value(0));

		// 9. Create STAFF user assigned to houseId and verify RBAC (STAFF cannot create
		// farms or access /admin/users)
		String staffUsername = "staff_" + UUID.randomUUID().toString().substring(0, 6);
		String staffPassword = "Staff-" + UUID.randomUUID();
		this.mockMvc
			.perform(post("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("username", staffUsername, "email",
						staffUsername + "@smartpoultry.local", "password", staffPassword, "roles",
						java.util.List.of("STAFF"), "houseIds", java.util.List.of(houseId)))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.houseAssignments[0]").value(houseId));

		String staffToken = loginAndExtractToken(staffUsername, staffPassword);

		this.mockMvc
			.perform(get("/api/v1/farms").param("name", farmName)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.totalElements").value(1));

		this.mockMvc
			.perform(post("/api/v1/farms").header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("code", "FORBIDDEN_FARM", "name", "Blocked"))))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

		this.mockMvc.perform(get("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
	}

	private String loginAndExtractToken(String username, String password) throws Exception {
		MvcResult loginResult = this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("username", username, "password", password))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.success").value(true))
			.andReturn();
		return readJson(loginResult).at("/data/accessToken").asText();
	}

	private JsonNode readJson(MvcResult result) throws Exception {
		return this.objectMapper.readTree(result.getResponse().getContentAsString());
	}

}
