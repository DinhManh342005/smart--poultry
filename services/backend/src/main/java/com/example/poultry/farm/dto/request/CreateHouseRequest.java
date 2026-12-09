package com.example.poultry.farm.dto.request;

import java.math.BigDecimal;

import com.example.poultry.farm.domain.HouseOrientation;
import com.example.poultry.farm.domain.HouseStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateHouseRequest(@NotBlank @Size(max = 36) String farmId, @NotBlank @Size(max = 50) String code,
		@NotBlank @Size(max = 255) String name, @NotNull @Min(0) Integer capacity, @Positive BigDecimal areaSqm,
		@Positive BigDecimal lengthM, @Positive BigDecimal widthM, @Positive BigDecimal heightM,
		HouseOrientation orientation, HouseStatus status) {

}
