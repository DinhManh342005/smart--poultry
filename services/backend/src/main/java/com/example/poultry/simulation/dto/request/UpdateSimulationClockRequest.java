package com.example.poultry.simulation.dto.request;

import java.time.Instant;
import java.time.LocalDate;

import com.example.poultry.simulation.domain.SimulationClockMode;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record UpdateSimulationClockRequest(@NotNull SimulationClockMode mode, Instant simulatedAt,
		LocalDate simulationDate, @Min(-3650) @Max(3650) Integer advanceDays,
		@Min(-525600) @Max(525600) Integer advanceMinutes,
		@DecimalMin("0.0") @DecimalMax("10000.0") Double speedMultiplier) {

}
