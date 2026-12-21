package com.example.poultry.simulation.controller;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.simulation.dto.request.UpdateSimulationClockRequest;
import com.example.poultry.simulation.dto.response.SimulationClockResponse;
import com.example.poultry.simulation.service.SimulationClockService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/simulation")
public class SimulationClockController {

	private final SimulationClockService simulationClockService;

	public SimulationClockController(SimulationClockService simulationClockService) {
		this.simulationClockService = simulationClockService;
	}

	@GetMapping("/clock")
	public ApiResponse<SimulationClockResponse> getClock() {
		return ApiResponse.ok(this.simulationClockService.getClock());
	}

	@PutMapping("/clock")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<SimulationClockResponse> updateClock(@Valid @RequestBody UpdateSimulationClockRequest request) {
		return ApiResponse.ok(this.simulationClockService.updateClock(request));
	}

}
