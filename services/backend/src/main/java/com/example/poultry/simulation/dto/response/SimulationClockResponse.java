package com.example.poultry.simulation.dto.response;

import java.time.Instant;
import java.time.LocalDate;

import com.example.poultry.simulation.domain.SimulationClockMode;

public record SimulationClockResponse(SimulationClockMode mode, boolean simulated, String sourceType,
		Instant currentTime, LocalDate simulationDate, Instant realTime, double speedMultiplier, long offsetSeconds,
		String updatedBy, Instant updatedAt) {

}
