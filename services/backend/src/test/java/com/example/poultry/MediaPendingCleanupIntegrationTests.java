package com.example.poultry;

import java.io.ByteArrayInputStream;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.example.poultry.common.config.RetentionProperties;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.dto.request.CreateUserRequest;
import com.example.poultry.identity.service.IdentityService;
import com.example.poultry.media.domain.MediaFileEntity;
import com.example.poultry.media.domain.MediaSourceType;
import com.example.poultry.media.domain.MediaStorageProvider;
import com.example.poultry.media.domain.MediaTypeKind;
import com.example.poultry.media.domain.MediaUploadStatus;
import com.example.poultry.media.repository.MediaFileRepository;
import com.example.poultry.media.service.MediaCleanupService;
import com.example.poultry.media.storage.MediaStorage;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class MediaPendingCleanupIntegrationTests {

	private static final byte[] ONE_PIXEL_PNG = Base64.getDecoder()
		.decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private IdentityService identityService;

	@Autowired
	private MediaFileRepository mediaFileRepository;

	@Autowired
	private MediaCleanupService mediaCleanupService;

	@Autowired
	private MediaStorage mediaStorage;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private RetentionProperties retentionProperties;

	@Test
	void givenExpiredAndFreshPendingMedia_whenCleanupRuns_thenOnlyExpiredMarkedFailedAndOrphanDeleted()
			throws Exception {
		assertThat(this.retentionProperties.telemetryDays()).isEqualTo(90);
		assertThat(this.retentionProperties.mediaDays()).isEqualTo(30);
		assertThat(this.retentionProperties.aiArtifactDays()).isEqualTo(30);

		String suffix = UUID.randomUUID().toString().substring(0, 6).toLowerCase();
		String mgrUser = "mgr_cln_" + suffix;
		String mgrPass = "Pw-" + UUID.randomUUID();
		String mgrId = this.identityService
			.createUser(new CreateUserRequest(mgrUser, mgrUser + "@smartpoultry.local", mgrPass, "Cleanup Manager",
					null, Set.of(RoleCode.FARM_MANAGER), null), null)
			.id();
		String mgrToken = login(mgrUser, mgrPass);

		Instant now = Instant.now();

		// 1. Expired PENDING media with an orphan local object
		String expiredId = UuidV7Generator.generate();
		String expiredKey = "media/" + expiredId + "/original.png";
		this.mediaStorage.putObject(expiredKey, new ByteArrayInputStream(ONE_PIXEL_PNG), ONE_PIXEL_PNG.length,
				"image/png");
		assertThat(this.mediaStorage.headObject(expiredKey)).isPresent();

		this.mediaFileRepository.saveAndFlush(new MediaFileEntity(expiredId, expiredKey, "abandoned.png",
				MediaTypeKind.IMAGE, ONE_PIXEL_PNG.length, "image/png", null, null, null, null, null,
				MediaSourceType.SIMULATED, "cleanup-test", now.minus(90, ChronoUnit.MINUTES), mgrId,
				MediaStorageProvider.LOCAL, MediaUploadStatus.PENDING));
		this.jdbcTemplate.update("UPDATE media_files SET created_at = ? WHERE id = ?",
				Timestamp.from(now.minus(90, ChronoUnit.MINUTES)), expiredId);

		// 2. Fresh PENDING media (10 minutes old) -> must remain PENDING
		String freshId = UuidV7Generator.generate();
		String freshKey = "media/" + freshId + "/original.png";
		this.mediaFileRepository.saveAndFlush(new MediaFileEntity(freshId, freshKey, "in-progress.png",
				MediaTypeKind.IMAGE, ONE_PIXEL_PNG.length, "image/png", null, null, null, null, null,
				MediaSourceType.SIMULATED, "cleanup-test", now.minus(10, ChronoUnit.MINUTES), mgrId,
				MediaStorageProvider.LOCAL, MediaUploadStatus.PENDING));
		this.jdbcTemplate.update("UPDATE media_files SET created_at = ? WHERE id = ?",
				Timestamp.from(now.minus(10, ChronoUnit.MINUTES)), freshId);

		// 3. Old READY media (120 minutes old) -> must remain READY
		String readyId = UuidV7Generator.generate();
		String readyKey = "media/" + readyId + "/original.png";
		this.mediaStorage.putObject(readyKey, new ByteArrayInputStream(ONE_PIXEL_PNG), ONE_PIXEL_PNG.length,
				"image/png");
		this.mediaFileRepository.saveAndFlush(new MediaFileEntity(readyId, readyKey, "completed.png",
				MediaTypeKind.IMAGE, ONE_PIXEL_PNG.length, "image/png", null, null, null, null, null,
				MediaSourceType.SIMULATED, "cleanup-test", now.minus(120, ChronoUnit.MINUTES), mgrId,
				MediaStorageProvider.LOCAL, MediaUploadStatus.READY));
		this.jdbcTemplate.update("UPDATE media_files SET created_at = ? WHERE id = ?",
				Timestamp.from(now.minus(120, ChronoUnit.MINUTES)), readyId);

		// Run cleanup
		int cleanedCount = this.mediaCleanupService.cleanupExpiredPendingUploads(now);
		assertThat(cleanedCount).isGreaterThanOrEqualTo(1);

		// Verify statuses and storage objects
		assertThat(this.mediaFileRepository.findById(expiredId).orElseThrow().getUploadStatus())
			.isEqualTo(MediaUploadStatus.FAILED);
		assertThat(this.mediaStorage.headObject(expiredKey)).isEmpty();

		assertThat(this.mediaFileRepository.findById(freshId).orElseThrow().getUploadStatus())
			.isEqualTo(MediaUploadStatus.PENDING);

		assertThat(this.mediaFileRepository.findById(readyId).orElseThrow().getUploadStatus())
			.isEqualTo(MediaUploadStatus.READY);
		assertThat(this.mediaStorage.headObject(readyKey)).isPresent();

		// Verify API behavior on FAILED media: GET metadata returns FAILED; /complete,
		// /content, and /analysis-jobs all return 422 BUSINESS_RULE_VIOLATION
		this.mockMvc
			.perform(get("/api/v1/media/{mediaId}", expiredId).header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("FAILED"));

		this.mockMvc
			.perform(post("/api/v1/media/{mediaId}/complete", expiredId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		this.mockMvc
			.perform(get("/api/v1/media/{mediaId}/content", expiredId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));

		this.mockMvc
			.perform(post("/api/v1/media/{mediaId}/analysis-jobs", expiredId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"taskType\":\"DETECTION\"}"))
			.andExpect(status().isUnprocessableEntity())
			.andExpect(jsonPath("$.error.code").value("BUSINESS_RULE_VIOLATION"));
	}

	private String login(String username, String password) throws Exception {
		MvcResult res = this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("username", username, "password", password))))
			.andExpect(status().isOk())
			.andReturn();
		return this.objectMapper.readTree(res.getResponse().getContentAsString()).at("/data/accessToken").asText();
	}

}
