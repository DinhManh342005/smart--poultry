package com.example.poultry.iot.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.iot")
public record IotProperties(@NotBlank String sharedDeviceToken, @Positive long staleThresholdSeconds,
		@Positive long maxClockSkewSeconds, @Positive long commandTimeoutSeconds) {

}
