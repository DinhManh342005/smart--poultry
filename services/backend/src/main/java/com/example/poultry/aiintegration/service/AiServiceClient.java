package com.example.poultry.aiintegration.service;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;

import com.example.poultry.aiintegration.config.AiClientProperties;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class AiServiceClient {

	private static final Logger log = LoggerFactory.getLogger(AiServiceClient.class);

	private final AiClientProperties properties;

	private final ObjectMapper objectMapper;

	private final RestClient restClient;

	private volatile String baseUrlOverride;

	public AiServiceClient(AiClientProperties properties, ObjectMapper objectMapper) {
		this.properties = properties;
		this.objectMapper = objectMapper;
		HttpClient httpClient = HttpClient.newBuilder()
			.version(HttpClient.Version.HTTP_1_1)
			.connectTimeout(Duration.ofMillis(properties.connectTimeoutMs()))
			.build();
		JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
		factory.setReadTimeout(Duration.ofMillis(properties.readTimeoutMs()));
		this.restClient = RestClient.builder().requestFactory(factory).build();
	}

	public void setBaseUrlOverride(String baseUrlOverride) {
		this.baseUrlOverride = baseUrlOverride;
	}

	public JsonNode postInternal(String internalPath, Map<String, Object> snakeCasePayload) {
		String effectiveBase = resolveBaseUrl();
		String url = effectiveBase + internalPath;
		try {
			RestClient.RequestBodySpec requestSpec = this.restClient.post()
				.uri(url)
				.contentType(MediaType.APPLICATION_JSON)
				.accept(MediaType.APPLICATION_JSON);
			String requestId = MDC.get("requestId");
			if (requestId != null && !requestId.isBlank()) {
				requestSpec = requestSpec.header("X-Request-ID", requestId);
			}
			String internalToken = this.properties.internalToken();
			if (internalToken != null && !internalToken.isBlank()) {
				requestSpec = requestSpec.header("X-AI-Internal-Token", internalToken.trim());
			}
			String rawBody = requestSpec.body(snakeCasePayload).retrieve().body(String.class);

			if (rawBody == null || rawBody.isBlank()) {
				throw new BusinessException(ErrorCode.AI_RESPONSE_INVALID, "AI Service returned an empty response");
			}
			JsonNode root = this.objectMapper.readTree(rawBody);
			validateEnvelope(root);
			return root;
		}
		catch (BusinessException ex) {
			throw ex;
		}
		catch (HttpClientErrorException ex) {
			log.warn("AI Service rejected payload at {} with status {}: {}", internalPath, ex.getStatusCode(),
					ex.getResponseBodyAsString());
			throw new BusinessException(ErrorCode.AI_RESPONSE_INVALID,
					"AI Service rejected analysis payload (" + ex.getStatusCode().value() + ")");
		}
		catch (ResourceAccessException | HttpServerErrorException ex) {
			log.warn("AI Service unavailable at {}: {}", url, ex.getMessage());
			throw new BusinessException(ErrorCode.AI_SERVICE_UNAVAILABLE,
					"AI Service is currently unavailable or timed out");
		}
		catch (RestClientException ex) {
			log.warn("AI Service communication error at {}: {}", url, ex.getMessage());
			throw new BusinessException(ErrorCode.AI_SERVICE_UNAVAILABLE, "AI Service communication failed");
		}
		catch (Exception ex) {
			log.warn("Invalid JSON response from AI Service at {}: {}", internalPath, ex.getMessage());
			throw new BusinessException(ErrorCode.AI_RESPONSE_INVALID, "AI Service returned malformed JSON");
		}
	}

	private void validateEnvelope(JsonNode root) {
		if (root == null || !root.isObject() || root.path("model_name").asText().isBlank()
				|| root.path("model_version").asText().isBlank() || root.path("generated_at").asText().isBlank()
				|| !root.hasNonNull("result") || !root.get("result").isObject()) {
			throw new BusinessException(ErrorCode.AI_RESPONSE_INVALID,
					"AI Service response is missing required BaseAIResponse fields");
		}
	}

	private String resolveBaseUrl() {
		String raw = (this.baseUrlOverride != null && !this.baseUrlOverride.isBlank()) ? this.baseUrlOverride
				: this.properties.baseUrl();
		return raw.endsWith("/") ? raw.substring(0, raw.length() - 1) : raw;
	}

}
