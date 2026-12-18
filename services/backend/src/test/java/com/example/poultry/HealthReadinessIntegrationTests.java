package com.example.poultry;

import java.util.Map;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.web.HealthController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class HealthReadinessIntegrationTests {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void givenHealthyDatabase_whenGetHealthReadyWithoutAuth_thenReturns200Up() throws Exception {
		this.mockMvc.perform(get("/api/v1/health/ready").header("X-Request-Id", "req-ready-01"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.success").value(true))
			.andExpect(jsonPath("$.meta.requestId").value("req-ready-01"))
			.andExpect(jsonPath("$.data.status").value("UP"))
			.andExpect(jsonPath("$.data.service").value("smart-poultry-backend"))
			.andExpect(jsonPath("$.data.checks.database").value("UP"));
	}

	@Test
	void givenDatabaseFailure_whenReadinessChecked_thenReturns503WithoutLeakingInternalDetails() {
		JdbcTemplate failingJdbc = new JdbcTemplate() {
			@Override
			public <T> T queryForObject(String sql, Class<T> requiredType) {
				throw new DataAccessResourceFailureException("jdbc:mysql://secret-host:3306 connection refused");
			}
		};
		HealthController controller = new HealthController(failingJdbc);

		ResponseEntity<ApiResponse<Map<String, Object>>> response = controller.readiness();

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().success()).isFalse();
		assertThat(response.getBody().error()).isNotNull();
		assertThat(response.getBody().error().code()).isEqualTo("SERVICE_UNAVAILABLE");
		assertThat(response.getBody().error().message()).doesNotContain("secret-host");
	}

}
