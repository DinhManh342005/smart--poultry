package com.example.poultry.farm.controller;

import java.util.List;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.farm.domain.HouseStatus;
import com.example.poultry.farm.dto.request.CreateHouseRequest;
import com.example.poultry.farm.dto.request.UpdateHouseRequest;
import com.example.poultry.farm.dto.request.UpsertHouseThresholdRequest;
import com.example.poultry.farm.dto.response.HouseOverviewResponse;
import com.example.poultry.farm.dto.response.HouseResponse;
import com.example.poultry.farm.dto.response.HouseThresholdResponse;
import com.example.poultry.farm.service.FarmService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/houses")
public class HouseController {

	private final FarmService farmService;

	public HouseController(FarmService farmService) {
		this.farmService = farmService;
	}

	@GetMapping
	public ApiResponse<PageResponse<HouseResponse>> listHouses(@RequestParam(required = false) String farmId,
			@RequestParam(required = false) HouseStatus status, @RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
		return ApiResponse.ok(this.farmService.listHouses(farmId, status, pageable));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<HouseResponse> createHouse(@Valid @RequestBody CreateHouseRequest request) {
		return ApiResponse.ok(this.farmService.createHouse(request));
	}

	@GetMapping("/{houseId}")
	public ApiResponse<HouseResponse> getHouse(@PathVariable String houseId) {
		return ApiResponse.ok(this.farmService.getHouse(houseId));
	}

	@PatchMapping("/{houseId}")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<HouseResponse> updateHouse(@PathVariable String houseId,
			@Valid @RequestBody UpdateHouseRequest request) {
		return ApiResponse.ok(this.farmService.updateHouse(houseId, request));
	}

	@GetMapping("/{houseId}/overview")
	public ApiResponse<HouseOverviewResponse> getHouseOverview(@PathVariable String houseId) {
		return ApiResponse.ok(this.farmService.getHouseOverview(houseId));
	}

	@GetMapping("/{houseId}/thresholds")
	public ApiResponse<List<HouseThresholdResponse>> listThresholds(@PathVariable String houseId) {
		return ApiResponse.ok(this.farmService.listThresholds(houseId));
	}

	@PutMapping("/{houseId}/thresholds")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<List<HouseThresholdResponse>> upsertThresholds(@PathVariable String houseId,
			@RequestBody @NotEmpty List<@Valid UpsertHouseThresholdRequest> requests) {
		return ApiResponse.ok(this.farmService.upsertThresholds(houseId, requests));
	}

}
