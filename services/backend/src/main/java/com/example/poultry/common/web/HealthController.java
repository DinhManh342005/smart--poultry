package com.example.poultry.common.web;

import java.util.LinkedHashMap;
import java.util.Map;

import com.example.poultry.common.response.ApiError;
import com.example.poultry.common.response.ApiResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class HealthController {

	private static final Logger log = LoggerFactory.getLogger(HealthController.class);

	private static final String SERVICE_NAME = "smart-poultry-backend";

	private final JdbcTemplate jdbcTemplate;

	public HealthController(JdbcTemplate jdbcTemplate) {
		this.jdbcTemplate = jdbcTemplate;
	}

	@GetMapping("/health")
	public ApiResponse<Map<String, String>> health() {
		return ApiResponse.ok(Map.of("status", "UP", "service", SERVICE_NAME));
	}

	@GetMapping("/health/ready")
	public ResponseEntity<ApiResponse<Map<String, Object>>> readiness() {
		try {
			Integer probe = this.jdbcTemplate.queryForObject("SELECT 1", Integer.class);
			if (probe != null && probe == 1) {
				Map<String, Object> payload = new LinkedHashMap<>();
				payload.put("status", "UP");
				payload.put("service", SERVICE_NAME);
				payload.put("checks", Map.of("database", "UP"));
				return ResponseEntity.ok(ApiResponse.ok(payload));
			}
		}
		catch (DataAccessException ex) {
			log.warn("Database readiness check failed: {}", ex.getMostSpecificCause().getMessage());
		}
		catch (RuntimeException ex) {
			log.warn("Unexpected error during database readiness check: {}", ex.getMessage());
		}

		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
			.body(ApiResponse.failure(ApiError.of("SERVICE_UNAVAILABLE", "Database connection is not ready"), null));
	}

}