package com.example.poultry.iot.dto.request;

import java.math.BigDecimal;

import com.example.poultry.iot.domain.ReadingQuality;
import com.example.poultry.iot.domain.SensorMetric;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TelemetryReadingItemRequest(@NotNull SensorMetric metric, @NotNull BigDecimal value,
		@NotBlank @Size(max = 20) String unit, ReadingQuality quality) {

}
