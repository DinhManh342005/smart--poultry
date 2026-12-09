package com.example.poultry.farm.dto.request;

import java.math.BigDecimal;

import com.example.poultry.farm.domain.ThresholdMetric;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpsertHouseThresholdRequest(@NotNull ThresholdMetric metric, BigDecimal minNormal, BigDecimal maxNormal,
		BigDecimal minAttention, BigDecimal maxAttention, BigDecimal minCritical, BigDecimal maxCritical,
		@NotBlank @Size(max = 20) String unit) {

}
