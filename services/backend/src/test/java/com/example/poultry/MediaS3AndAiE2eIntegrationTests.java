package com.example.poultry;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;

import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.dto.request.CreateUserRequest;
import com.example.poultry.identity.service.IdentityService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class MediaS3AndAiE2eIntegrationTests {

	private static final String TEST_BUCKET = "smart-poultry-media-test";

	private static final String TEST_ACCESS_KEY = "test-b2-key-id";

	private static final String TEST_SECRET_KEY = "test-b2-secret-application-key";

	private static final String TEST_AI_TOKEN = "test-ai-internal-token-e2e";

	// Minimal valid 1x1 transparent PNG
	private static final byte[] ONE_PIXEL_PNG = Base64.getDecoder()
		.decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");

	private static final ObjectMapper STATIC_MAPPER = new ObjectMapper();

	private static final Map<String, StoredObject> MOCK_BUCKET_OBJECTS = new ConcurrentHashMap<>();

	private static final AtomicReference<String> LAST_AI_TOKEN_HEADER = new AtomicReference<>();

	private static final AtomicReference<String> LAST_AI_MEDIA_URL = new AtomicReference<>();

	private static HttpServer mockS3Server;

	private static String mockS3Endpoint;

	private static HttpServer mockAiServer;

	private static String mockAiBaseUrl;

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private IdentityService identityService;

	@BeforeAll
	static void startMockServers() throws IOException {
		MOCK_BUCKET_OBJECTS.clear();
		startMockS3Server();
		startMockAiServer();
	}

	private static void startMockS3Server() throws IOException {
		mockS3Server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		mockS3Server.createContext("/" + TEST_BUCKET + "/", exchange -> {
			String method = exchange.getRequestMethod();
			String path = exchange.getRequestURI().getPath();
			String key = path.substring(("/" + TEST_BUCKET + "/").length());
			String query = exchange.getRequestURI().getRawQuery();
			String authHeader = exchange.getRequestHeaders().getFirst("Authorization");

			if ("PUT".equals(method)) {
				if (query == null || !query.contains("X-Amz-Algorithm=AWS4-HMAC-SHA256")
						|| !query.contains("X-Amz-Signature=")) {
					sendEmpty(exchange, 403);
					return;
				}
				byte[] bytes = exchange.getRequestBody().readAllBytes();
				String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
				MOCK_BUCKET_OBJECTS.put(key,
						new StoredObject(bytes, contentType == null ? "application/octet-stream" : contentType));
				exchange.getResponseHeaders().add("ETag", "\"mock-etag\"");
				sendEmpty(exchange, 200);
				return;
			}

			if ("HEAD".equals(method)) {
				if (authHeader == null || !authHeader.startsWith("AWS4-HMAC-SHA256 Credential=" + TEST_ACCESS_KEY)) {
					sendEmpty(exchange, 403);
					return;
				}
				StoredObject obj = MOCK_BUCKET_OBJECTS.get(key);
				if (obj == null) {
					sendEmpty(exchange, 404);
					return;
				}
				exchange.getResponseHeaders().add("Content-Type", obj.contentType());
				exchange.getResponseHeaders().add("Content-Length", String.valueOf(obj.bytes().length));
				exchange.sendResponseHeaders(200, -1);
				exchange.close();
				return;
			}

			if ("GET".equals(method)) {
				if (query == null || !query.contains("X-Amz-Algorithm=AWS4-HMAC-SHA256")
						|| !query.contains("X-Amz-Signature=")) {
					sendEmpty(exchange, 403);
					return;
				}
				StoredObject obj = MOCK_BUCKET_OBJECTS.get(key);
				if (obj == null) {
					sendEmpty(exchange, 404);
					return;
				}
				exchange.getResponseHeaders().add("Content-Type", obj.contentType());
				exchange.sendResponseHeaders(200, obj.bytes().length);
				try (OutputStream os = exchange.getResponseBody()) {
					os.write(obj.bytes());
				}
				return;
			}

			if ("DELETE".equals(method)) {
				MOCK_BUCKET_OBJECTS.remove(key);
				sendEmpty(exchange, 204);
				return;
			}

			sendEmpty(exchange, 405);
		});
		mockS3Server.start();
		mockS3Endpoint = "http://127.0.0.1:" + mockS3Server.getAddress().getPort();
	}

	private static void startMockAiServer() throws IOException {
		HttpClient client = HttpClient.newHttpClient();
		mockAiServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		mockAiServer.createContext("/internal/v1/vision/detect", exchange -> {
			String token = exchange.getRequestHeaders().getFirst("X-AI-Internal-Token");
			LAST_AI_TOKEN_HEADER.set(token);
			if (!TEST_AI_TOKEN.equals(token)) {
				sendJson(exchange, 401, Map.of("error_code", "UNAUTHORIZED", "message", "Invalid token"));
				return;
			}
			JsonNode req = STATIC_MAPPER.readTree(exchange.getRequestBody());
			String mediaUrl = req.path("media_url").asText("");
			LAST_AI_MEDIA_URL.set(mediaUrl);

			// Actually download media from the presigned GET URL to verify end-to-end
			// S3/B2 reachability
			try {
				HttpResponse<byte[]> downloadResp = client.send(
						HttpRequest.newBuilder(URI.create(mediaUrl)).GET().build(),
						HttpResponse.BodyHandlers.ofByteArray());
				if (downloadResp.statusCode() != 200 || downloadResp.body().length != ONE_PIXEL_PNG.length) {
					sendJson(exchange, 422, Map.of("error_code", "MEDIA_PROCESSING_ERROR", "message",
							"Failed to download presigned media"));
					return;
				}
			}
			catch (InterruptedException ex) {
				Thread.currentThread().interrupt();
				sendJson(exchange, 500, Map.of("error_code", "INTERNAL_ERROR", "message", "Interrupted"));
				return;
			}

			Map<String, Object> body = Map.of("request_id", req.get("job_id").asText(), "task_type", "DETECTION",
					"model_name", "yolov11s_chicken", "model_version", "1.0.0", "generated_at",
					Instant.now().toString(), "result_schema_version", "1.0", "warnings", List.of(), "result",
					Map.of("detections", List.of(), "sampled_frame_stats", List.of(), "count_per_frame", List.of(15),
							"region_distribution", List.of(), "dense_clusters", List.of(), "annotated_artifacts",
							List.of(), "processing_time_ms", 18, "frames_processed", 1, "media_width", 1,
							"media_height", 1));
			sendJson(exchange, 200, body);
		});
		mockAiServer.start();
		mockAiBaseUrl = "http://127.0.0.1:" + mockAiServer.getAddress().getPort();
	}

	@AfterAll
	static void stopMockServers() {
		if (mockAiServer != null) {
			mockAiServer.stop(0);
		}
		if (mockS3Server != null) {
			mockS3Server.stop(0);
		}
	}

	@DynamicPropertySource
	static void registerDynamicProperties(DynamicPropertyRegistry registry) {
		registry.add("app.media.storage-type", () -> "s3");
		registry.add("app.media.s3.endpoint", () -> mockS3Endpoint);
		registry.add("app.media.s3.region", () -> "us-west-004");
		registry.add("app.media.s3.bucket", () -> TEST_BUCKET);
		registry.add("app.media.s3.access-key-id", () -> TEST_ACCESS_KEY);
		registry.add("app.media.s3.secret-access-key", () -> TEST_SECRET_KEY);
		registry.add("app.media.s3.path-style-access", () -> "true");
		registry.add("app.ai.base-url", () -> mockAiBaseUrl);
		registry.add("app.ai.internal-token", () -> TEST_AI_TOKEN);
	}

	@Test
	void givenS3StorageMode_whenRunDirectUploadCompleteDownloadAndAiJob_thenEndToEndFlowSucceeds() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 6).toLowerCase();
		String mgrUser = "mgr_s3_" + suffix;
		String mgrPass = "Pw-" + UUID.randomUUID();
		this.identityService.createUser(new CreateUserRequest(mgrUser, mgrUser + "@smartpoultry.local", mgrPass,
				"S3 Manager", null, Set.of(RoleCode.FARM_MANAGER), null), null);
		String mgrToken = login(mgrUser, mgrPass);

		// 1. Authorization & validation checks
		String ticketPayload = this.objectMapper
			.writeValueAsString(Map.of("originalFilename", "coop_frame.png", "contentType", "image/png", "fileSize",
					ONE_PIXEL_PNG.length, "sourceType", "PUBLIC_DATASET", "sourceDataset", "b2-e2e-fixture"));

		this.mockMvc
			.perform(post("/api/v1/media/upload-ticket").contentType(MediaType.APPLICATION_JSON).content(ticketPayload))
			.andExpect(status().isUnauthorized());

		this.mockMvc
			.perform(post("/api/v1/media/upload-ticket").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(
						Map.of("originalFilename", "bad.txt", "contentType", "text/plain", "fileSize", 100))))
			.andExpect(status().isBadRequest());

		// 2. Request upload ticket -> PENDING media + presigned PUT URL (no secret
		// leaked)
		MvcResult ticketResult = this.mockMvc
			.perform(post("/api/v1/media/upload-ticket").header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(ticketPayload))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.data.status").value("PENDING"))
			.andExpect(jsonPath("$.data.requiredHeaders['Content-Type']").value("image/png"))
			.andReturn();

		JsonNode ticketData = this.objectMapper.readTree(ticketResult.getResponse().getContentAsString()).get("data");
		String mediaId = ticketData.get("mediaId").asText();
		String objectKey = ticketData.get("objectKey").asText();
		String uploadUrl = ticketData.get("uploadUrl").asText();

		assertThat(objectKey).isEqualTo("media/" + mediaId + "/original.png");
		assertThat(uploadUrl).contains("X-Amz-Algorithm=AWS4-HMAC-SHA256")
			.contains("X-Amz-Signature=")
			.doesNotContain(TEST_SECRET_KEY);

		// 3. Complete before upload -> 404; analysis job on PENDING media -> 422
		this.mockMvc
			.perform(post("/api/v1/media/{mediaId}/complete", mediaId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isNotFound());

		this.mockMvc
			.perform(post("/api/v1/media/{mediaId}/analysis-jobs", mediaId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"taskType\":\"DETECTION\"}"))
			.andExpect(status().isUnprocessableEntity());

		// 4. Direct PUT to mock S3/B2 using presigned PUT URL
		HttpClient httpClient = HttpClient.newHttpClient();
		HttpResponse<Void> putResponse = httpClient.send(HttpRequest.newBuilder(URI.create(uploadUrl))
			.header("Content-Type", "image/png")
			.PUT(HttpRequest.BodyPublishers.ofByteArray(ONE_PIXEL_PNG))
			.build(), HttpResponse.BodyHandlers.discarding());
		assertThat(putResponse.statusCode()).isEqualTo(200);

		// 5. Complete upload -> Backend verifies HeadObject and marks READY
		this.mockMvc
			.perform(post("/api/v1/media/{mediaId}/complete", mediaId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.status").value("READY"))
			.andExpect(jsonPath("$.data.storageProvider").value("S3"))
			.andExpect(jsonPath("$.data.fileSize").value(ONE_PIXEL_PNG.length))
			.andExpect(jsonPath("$.data.sourceDataset").value("b2-e2e-fixture"));

		// 6. GET /content returns 302 Found to presigned GET URL
		MvcResult contentResult = this.mockMvc
			.perform(get("/api/v1/media/{mediaId}/content", mediaId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isFound())
			.andExpect(header().exists(HttpHeaders.LOCATION))
			.andReturn();

		String presignedGetLocation = contentResult.getResponse().getHeader(HttpHeaders.LOCATION);
		assertThat(presignedGetLocation).contains("X-Amz-Signature=").doesNotContain(TEST_SECRET_KEY);
		HttpResponse<byte[]> downloaded = httpClient.send(
				HttpRequest.newBuilder(URI.create(presignedGetLocation)).GET().build(),
				HttpResponse.BodyHandlers.ofByteArray());
		assertThat(downloaded.statusCode()).isEqualTo(200);
		assertThat(downloaded.body()).isEqualTo(ONE_PIXEL_PNG);

		// 7. Create AI analysis job -> Backend sends presigned GET URL +
		// X-AI-Internal-Token -> AI downloads & succeeds
		MvcResult jobCreateResult = this.mockMvc
			.perform(post("/api/v1/media/{mediaId}/analysis-jobs", mediaId)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + mgrToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"taskType\":\"DETECTION\"}"))
			.andExpect(status().isCreated())
			.andReturn();

		String jobId = this.objectMapper.readTree(jobCreateResult.getResponse().getContentAsString())
			.path("data")
			.path("jobId")
			.asText();

		Awaitility.await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> {
			this.mockMvc
				.perform(get("/api/v1/analysis-jobs/{jobId}", jobId).header(HttpHeaders.AUTHORIZATION,
						"Bearer " + mgrToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.status").value("SUCCEEDED"));
		});

		assertThat(LAST_AI_TOKEN_HEADER.get()).isEqualTo(TEST_AI_TOKEN);
		assertThat(LAST_AI_MEDIA_URL.get()).contains(objectKey)
			.contains("X-Amz-Signature=")
			.doesNotContain(TEST_SECRET_KEY);

		this.mockMvc
			.perform(get("/api/v1/analysis-jobs/{jobId}/result", jobId).header(HttpHeaders.AUTHORIZATION,
					"Bearer " + mgrToken))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.data.result.countPerFrame[0]").value(15));
	}

	private String login(String username, String password) throws Exception {
		MvcResult result = this.mockMvc
			.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(this.objectMapper.writeValueAsString(Map.of("username", username, "password", password))))
			.andExpect(status().isOk())
			.andReturn();
		return this.objectMapper.readTree(result.getResponse().getContentAsString())
			.path("data")
			.path("accessToken")
			.asText();
	}

	private static void sendEmpty(HttpExchange exchange, int status) throws IOException {
		exchange.sendResponseHeaders(status, -1);
		exchange.close();
	}

	private static void sendJson(HttpExchange exchange, int status, Object body) throws IOException {
		byte[] bytes = STATIC_MAPPER.writeValueAsString(body).getBytes(StandardCharsets.UTF_8);
		exchange.getResponseHeaders().add("Content-Type", "application/json");
		exchange.sendResponseHeaders(status, bytes.length);
		try (OutputStream os = exchange.getResponseBody()) {
			os.write(bytes);
		}
	}

	private record StoredObject(byte[] bytes, String contentType) {
	}

}
