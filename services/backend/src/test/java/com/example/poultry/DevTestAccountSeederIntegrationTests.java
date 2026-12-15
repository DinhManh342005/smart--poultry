package com.example.poultry;

import java.util.Map;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = { "app.security.dev-seed-accounts.enabled=true" })
class DevTestAccountSeederIntegrationTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Test
	void whenDevSeedAccountsEnabled_thenAdminManagerAndStaffCanLogin() throws Exception {
		assertLoginWithRole("admin", "admin", "ADMIN");
		assertLoginWithRole("manager", "manager", "FARM_MANAGER");
		assertLoginWithRole("staff", "staff", "STAFF");
	}

	private void assertLoginWithRole(String username, String password, String expectedRole) throws Exception {
		this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("username", username, "password", password))))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.success").value(true))
			.andExpect(jsonPath("$.data.accessToken").isNotEmpty())
			.andExpect(jsonPath("$.data.user.username").value(username))
			.andExpect(jsonPath("$.data.user.roles[0]").value(expectedRole));
	}

}
