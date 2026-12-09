package com.example.poultry.farm.dto.request;

import java.math.BigDecimal;

import com.example.poultry.farm.domain.HouseOrientation;
import com.example.poultry.farm.domain.HouseStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record UpdateHouseRequest(@Size(max = 255) String name, @Min(0) Integer capacity, @Positive BigDecimal areaSqm,
		@Positive BigDecimal lengthM, @Positive BigDecimal widthM, @Positive BigDecimal heightM,
		HouseOrientation orientation, HouseStatus status) {

}
