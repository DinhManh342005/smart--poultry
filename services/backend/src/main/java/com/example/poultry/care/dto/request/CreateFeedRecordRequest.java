package com.example.poultry.care.dto.request;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.example.poultry.care.domain.CareSourceType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateFeedRecordRequest(@NotNull LocalDate recordDate,
		@NotNull @DecimalMin(value = "0.001") BigDecimal amount, @Size(max = 20) String unit,
		@Size(max = 36) String feedTypeId, CareSourceType sourceType, @Size(max = 2000) String notes) {

}
