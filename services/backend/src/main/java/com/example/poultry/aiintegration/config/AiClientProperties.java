package com.example.poultry.aiintegration.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.ai")
public record AiClientProperties(@NotBlank String baseUrl, String internalToken, @Positive int connectTimeoutMs,
		@Positive int readTimeoutMs, boolean asyncVisionEnabled, String mediaAccessBaseUrl) {

}
