package com.example.poultry.farm.controller;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.farm.domain.FarmStatus;
import com.example.poultry.farm.dto.request.CreateFarmRequest;
import com.example.poultry.farm.dto.request.UpdateFarmRequest;
import com.example.poultry.farm.dto.response.FarmResponse;
import com.example.poultry.farm.service.FarmService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/farms")
public class FarmController {

	private final FarmService farmService;

	public FarmController(FarmService farmService) {
		this.farmService = farmService;
	}

	@GetMapping
	public ApiResponse<PageResponse<FarmResponse>> listFarms(@RequestParam(required = false) String name,
			@RequestParam(required = false) FarmStatus status, @RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
		return ApiResponse.ok(this.farmService.listFarms(name, status, pageable));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<FarmResponse> createFarm(@Valid @RequestBody CreateFarmRequest request) {
		return ApiResponse.ok(this.farmService.createFarm(request));
	}

	@GetMapping("/{farmId}")
	public ApiResponse<FarmResponse> getFarm(@PathVariable String farmId) {
		return ApiResponse.ok(this.farmService.getFarm(farmId));
	}

	@PatchMapping("/{farmId}")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<FarmResponse> updateFarm(@PathVariable String farmId,
			@Valid @RequestBody UpdateFarmRequest request) {
		return ApiResponse.ok(this.farmService.updateFarm(farmId, request));
	}

}
