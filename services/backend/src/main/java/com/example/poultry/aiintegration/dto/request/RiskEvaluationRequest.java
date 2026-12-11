package com.example.poultry.aiintegration.dto.request;

import java.util.List;
import java.util.Map;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RiskEvaluationRequest(@NotBlank @Size(max = 36) String houseId, List<Map<String, Object>> forecasts,
		List<Map<String, Object>> regionObservations) {

}
