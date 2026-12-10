package com.example.poultry;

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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class FlockCareAndKnowledgeIntegrationTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private IdentityService identityService;

	@Test
	void givenHouseAndUsers_whenManageFlockLifecycleCareVaccinationsAndKnowledge_thenAllBusinessRulesHold()
			throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
		String managerUsername = "mgr_w3_" + suffix.toLowerCase();
		String managerPassword = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(managerUsername, managerUsername + "@smartpoultry.local",
				managerPassword, "Wave 3 Manager", null, Set.of(RoleCode.FARM_MANAGER), null), null);
		String managerToken = login(managerUsername, managerPassword);

		// 1. Create Farm & House (capacity = 1000)
		String farmId = createFarm(managerToken, "FARM_W3_" + suffix);
		String houseId = createHouse(managerToken, farmId, "HOUSE_W3_" + suffix, 1000);

		String staffUsername = "staff_w3_" + suffix.toLowerCase();
		String staffPassword = "Pw-" + UUID.randomUUID();
		String staffUserId = this.identityService
			.createUser(new CreateUserRequest(staffUsername, staffUsername + "@smartpoultry.local", staffPassword,
					"Wave 3 Staff", null, Set.of(RoleCode.STAFF), Set.of(houseId)), null)
			.id();
		String staffToken = login(staffUsername, staffPassword);

		// 2. RBAC & Capacity checks on Flock creation
		LocalDate startDate = LocalDate.now(ZoneOffset.UTC).minusDays(16);
		this.mockMvc
			.perform(post("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "code", "FLOCK_FORBIDDEN",
						"startDate", startDate.toString(), "initialCount", 500))))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

		this.mockMvc
			.perform(post("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "code", "FLOCK_OVER_CAP",
						"startDate", startDate.toString(), "initialCount", 1200))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		// 3. Manager creates ACTIVE flock (16 days old -> GROWING stage)
		String flockCode = "FLOCK_01_" + suffix;
		MvcResult flockRes = this.mockMvc
			.perform(post("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("houseId", houseId, "code", flockCode, "breedType", "ROSS_308",
							"startDate", startDate.toString(), "initialCount", 900, "sourceType", "REAL_OBSERVATION"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.code").value(flockCode))
			.andExpect(jsonPath("$.data.initialCount").value(900))
			.andExpect(jsonPath("$.data.currentCount").value(900))
			.andExpect(jsonPath("$.data.ageInDays").value(16))
			.andExpect(jsonPath("$.data.developmentStage").value("GROWING"))
			.andReturn();
		String flockId = readJson(flockRes).at("/data/id").asText();

		// REQ-FLOCK-007: Reject second ACTIVE flock in the same house (409)
		this.mockMvc
			.perform(post("/api/v1/flocks").header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("houseId", houseId, "code", "FLOCK_02_" + suffix,
						"startDate", startDate.toString(), "initialCount", 100))))
			.andExpect(status().isConflict())
			.andExpect(jsonPath("$.error.code").value("RESOURCE_CONFLICT"));

		// House overview exposes activeFlock & flockCount = 1
		this.mockMvc
			.perform(get("/api/v1/houses/{houseId}/overview", houseId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + staffToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.flockCount").value(1))
			.andExpect(jsonPath("$.data.activeFlock.id").value(flockId))
			.andExpect(jsonPath("$.data.activeFlock.developmentStage").value("GROWING"));

		// 4. STAFF records daily records and mortality event
		LocalDate day15 = startDate.plusDays(15);
		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/daily-records", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("recordDate", day15.toString(), "currentCount",
						895, "averageWeight", 540.5, "feedAmount", 62.5, "waterAmount", 118.0, "mortalityCount", 5,
						"sourceType", "REAL_OBSERVATION"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.ageInDays").value(15))
			.andExpect(jsonPath("$.data.averageWeight").value(540.5));

		// Duplicate daily record on same date -> 409
		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/daily-records", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("recordDate", day15.toString(), "currentCount", 895))))
			.andExpect(status().isConflict());

		// Mortality event reduces flock currentCount (900 -> 892); excessive mortality
		// rejected (422)
		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/events", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("eventType", "MORTALITY", "quantity", 8,
						"occurredAt", Instant.now().toString(), "reason", "Heat stress observation"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.performedBy").value(staffUserId));

		this.mockMvc
			.perform(get("/api/v1/flocks/{flockId}", flockId).header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.currentCount").value(892));

		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/events", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("eventType", "CULLING", "quantity", 950, "occurredAt", Instant.now().toString()))))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		// 5. Care module: FeedType, FeedRecord, WaterRecord, CareSchedule, CareRecord,
		// Vaccination
		MvcResult feedTypeRes = this.mockMvc
			.perform(post("/api/v1/feed-types").header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("code", "GROWER_PELLET_" + suffix, "name",
						"Grower Pellet 20%", "unit", "KG", "stage", "GROWER"))))
			.andExpect(status().isCreated())
			.andReturn();
		String feedTypeId = readJson(feedTypeRes).at("/data/id").asText();

		this.mockMvc.perform(post("/api/v1/flocks/{flockId}/feed-records", flockId)
			.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
			.contentType(MediaType.APPLICATION_JSON)
			.content(this.objectMapper.writeValueAsString(Map.of("recordDate", LocalDate.now(ZoneOffset.UTC).toString(),
					"amount", 68.25, "unit", "KG", "feedTypeId", feedTypeId))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.feedTypeName").value("Grower Pellet 20%"));

		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/water-records", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("recordDate", LocalDate.now(ZoneOffset.UTC).toString(), "amount", 132.5, "unit", "L"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.unit").value("L"));

		MvcResult scheduleRes = this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/care-schedules", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper
					.writeValueAsString(Map.of("title", "Newcastle booster vaccination", "type", "VACCINATION",
							"scheduledAt", Instant.now().plusSeconds(3600).toString(), "assignee", staffUserId))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.status").value("PENDING"))
			.andReturn();
		String scheduleId = readJson(scheduleRes).at("/data/id").asText();

		this.mockMvc
			.perform(post("/api/v1/care-schedules/{scheduleId}/records", scheduleId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("completedAt", Instant.now().toString(), "result",
						"SUCCESS", "note", "Completed drinking-water dose"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.result").value("SUCCESS"));

		this.mockMvc
			.perform(get("/api/v1/flocks/{flockId}/care-schedules", flockId).param("status", "COMPLETED")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1));

		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/vaccinations", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("vaccineName", "ND-Lasota", "vaccineType", "LIVE",
						"batchNumber", "LOT-2026-12", "administeredAt", Instant.now().toString(), "dosage",
						"1 dose/bird", "route", "DRINKING_WATER"))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.vaccineName").value("ND-Lasota"))
			.andExpect(jsonPath("$.data.route").value("DRINKING_WATER"));

		this.mockMvc
			.perform(get("/api/v1/flocks/{flockId}/vaccinations", flockId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + staffToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.length()").value(1));

		// 6. Complete flock -> status COMPLETED, locks subsequent events, frees house for
		// next batch
		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/complete", flockId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + managerToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("COMPLETED"))
			.andExpect(jsonPath("$.data.completedAt").isNotEmpty());

		this.mockMvc
			.perform(post("/api/v1/flocks/{flockId}/events", flockId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("eventType", "MORTALITY", "quantity", 1, "occurredAt", Instant.now().toString()))))
			.andExpect(status().isUnprocessableEntity());

		// 7. Knowledge module: enforce sourceReference (REQ-CARE-003/REQ-KNOW-001) &
		// referenceOnly (REQ-KNOW-002)
		this.mockMvc
			.perform(post("/api/v1/knowledge-articles").header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("title", "Missing source", "content", "Text",
						"category", "VENTILATION", "sourceType", "INTERNAL_PROCEDURE"))))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));

		MvcResult articleRes = this.mockMvc
			.perform(post("/api/v1/knowledge-articles").header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("title", "Broiler Ventilation Checklist " + suffix,
						"content", "Verify fan operation and air inlet symmetry before manual speed change.",
						"category", "VENTILATION", "applicableStages", List.of("GROWING", "FINISHING"),
						"sourceReference", "Ross Broiler Management Handbook (2025), Section 5", "sourceType",
						"OFFICIAL_GUIDELINE", "tags", List.of("ventilation", "airflow"), "published", true))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.referenceOnly").value(true))
			.andExpect(jsonPath("$.data.published").value(true))
			.andReturn();
		String slug = readJson(articleRes).at("/data/slug").asText();

		this.mockMvc
			.perform(get("/api/v1/knowledge-articles/{slug}", slug).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + staffToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.referenceOnly").value(true))
			.andExpect(jsonPath("$.data.applicableStages.length()").value(2));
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
				.content(this.objectMapper.writeValueAsString(Map.of("code", code, "name", "Wave 3 Farm"))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private String createHouse(String token, String farmId, String code, int capacity) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/houses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("farmId", farmId, "code", code, "name", "Wave 3 House", "capacity", capacity))))
			.andExpect(status().isCreated())
			.andReturn();
		return readJson(res).at("/data/id").asText();
	}

	private JsonNode readJson(MvcResult result) throws Exception {
		return this.objectMapper.readTree(result.getResponse().getContentAsString());
	}

}
