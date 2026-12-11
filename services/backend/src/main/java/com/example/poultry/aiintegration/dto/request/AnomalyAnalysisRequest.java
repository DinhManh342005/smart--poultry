package com.example.poultry.aiintegration.dto.request;

import java.time.Instant;
import java.util.List;

import com.example.poultry.iot.domain.SensorMetric;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AnomalyAnalysisRequest(@NotBlank @Size(max = 36) String houseId, Instant from, Instant to,
		List<SensorMetric> metrics, SensorMetric metric, @DecimalMin("0.5") @DecimalMax("0.999") Double sensitivity,
		@Size(max = 100) String modelName) {

}
