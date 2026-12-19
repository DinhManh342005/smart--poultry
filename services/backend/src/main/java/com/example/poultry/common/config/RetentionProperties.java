package com.example.poultry.common.config;

import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Configurable retention windows for telemetry, media, and AI artifacts. Defaults are
 * provisional until DEC-019 is approved by the project owner.
 */
@Validated
@ConfigurationProperties(prefix = "app.retention")
public record RetentionProperties(@DefaultValue("90") @Positive int telemetryDays,
		@DefaultValue("30") @Positive int mediaDays, @DefaultValue("30") @Positive int aiArtifactDays) {

}
