package com.example.poultry;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.flywaydb.core.api.MigrationState;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class PoultryApplicationTests {

	private static final Set<String> EXPECTED_TABLES = Set.of("users", "roles", "user_roles", "user_house_assignments",
			"farms", "houses", "house_thresholds", "house_devices", "flocks", "flock_daily_records", "flock_events",
			"feed_types", "feed_records", "water_records", "care_schedules", "care_records", "vaccinations", "devices",
			"sensor_readings", "device_commands", "media_files", "analysis_jobs", "analysis_results", "alerts",
			"control_modes", "control_policies", "control_decisions", "knowledge_articles", "audit_logs");

	@Autowired
	private Flyway flyway;

	@Autowired
	private DataSource dataSource;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void contextLoads() {
	}

	@Test
	void givenCleanDatabase_whenContextStarts_thenFlywayAppliesBaselineSchemaAndDefaultRoles() throws SQLException {
		MigrationInfo current = this.flyway.info().current();
		assertThat(current).isNotNull();
		assertThat(current.getVersion().getVersion()).isEqualTo("1");
		assertThat(current.getState()).isEqualTo(MigrationState.SUCCESS);

		Set<String> actualTables = new HashSet<>();
		try (Connection connection = this.dataSource.getConnection();
				ResultSet rs = connection.getMetaData()
					.getTables(connection.getCatalog(), connection.getSchema(), "%", new String[] { "TABLE" })) {
			while (rs.next()) {
				String tableSchema = rs.getString("TABLE_SCHEM");
				String tableName = rs.getString("TABLE_NAME").toLowerCase(Locale.ROOT);
				if (!"information_schema".equalsIgnoreCase(tableSchema) && !"flyway_schema_history".equals(tableName)) {
					actualTables.add(tableName);
				}
			}
		}
		assertThat(actualTables).isEqualTo(EXPECTED_TABLES);

		List<String> roleCodes = this.jdbcTemplate.queryForList("SELECT code FROM roles ORDER BY code", String.class);
		assertThat(roleCodes).containsExactly("ADMIN", "FARM_MANAGER", "STAFF");
	}

}