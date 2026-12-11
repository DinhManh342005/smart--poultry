package com.example.poultry.alert.config;

import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.alert")
public record AlertProperties(@PositiveOrZero long dedupCooldownSeconds) {

}
