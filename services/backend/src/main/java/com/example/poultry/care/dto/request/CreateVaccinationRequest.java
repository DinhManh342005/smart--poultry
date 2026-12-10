package com.example.poultry.care.dto.request;

import java.time.Instant;

import com.example.poultry.care.domain.CareSourceType;
import com.example.poultry.care.domain.VaccinationRoute;
import com.example.poultry.care.domain.VaccineType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateVaccinationRequest(@NotBlank @Size(max = 255) String vaccineName, VaccineType vaccineType,
		@Size(max = 255) String manufacturer, @Size(max = 100) String batchNumber, @NotNull Instant administeredAt,
		@Size(max = 100) String dosage, VaccinationRoute route, @Size(max = 2000) String notes,
		CareSourceType sourceType) {

}
