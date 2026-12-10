package com.example.poultry.flock.dto.request;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.example.poultry.flock.domain.FlockSourceType;
import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateFlockDailyRecordRequest(@NotNull LocalDate recordDate, @Min(0) Integer currentCount,
		@JsonAlias("averageWeightG") @DecimalMin("0.0") BigDecimal averageWeight,
		@JsonAlias("feedAmountKg") @DecimalMin("0.0") BigDecimal feedAmount,
		@JsonAlias("waterAmountL") @DecimalMin("0.0") BigDecimal waterAmount, @Min(0) Integer mortalityCount,
		@Min(0) Integer cullCount, FlockSourceType sourceType, @Size(max = 2000) String notes) {

}
