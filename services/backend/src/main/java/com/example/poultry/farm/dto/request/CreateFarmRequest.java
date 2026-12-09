package com.example.poultry.farm.dto.request;

import java.math.BigDecimal;

import com.example.poultry.farm.domain.FarmStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateFarmRequest(@NotBlank @Size(max = 50) String code, @NotBlank @Size(max = 255) String name,
		@Size(max = 1000) String address, @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal latitude,
		@DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal longitude, FarmStatus status) {

}
