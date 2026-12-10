package com.example.poultry.flock.dto.request;

import java.time.LocalDate;

import com.example.poultry.flock.domain.FlockSourceType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateFlockRequest(@NotBlank @Size(max = 36) String houseId, @NotBlank @Size(max = 50) String code,
		@Size(max = 100) String breedType, @NotNull LocalDate startDate, @NotNull @Min(1) Integer initialCount,
		FlockSourceType sourceType, @Size(max = 2000) String notes) {

}
