package com.example.poultry.aiintegration.dto.request;

import com.example.poultry.iot.domain.SensorMetric;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ForecastAnalysisRequest(@NotBlank @Size(max = 36) String houseId, @NotNull SensorMetric metric,
		@Min(5) @Max(60) Integer horizonMinutes, @Min(1) @Max(10080) Integer historyMinutes,
		@Size(max = 100) String modelName) {

}
