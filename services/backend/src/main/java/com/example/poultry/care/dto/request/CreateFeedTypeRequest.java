package com.example.poultry.care.dto.request;

import java.math.BigDecimal;

import com.example.poultry.care.domain.FeedStage;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateFeedTypeRequest(@Size(max = 50) String code, @NotBlank @Size(max = 255) String name,
		@Size(max = 2000) String description, @Size(max = 20) String unit,
		@DecimalMin("0.0") @DecimalMax("100.0") BigDecimal proteinPercent, @DecimalMin("0.0") BigDecimal energyKcalKg,
		FeedStage stage, Boolean active) {

}
