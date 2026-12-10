package com.example.poultry.flock.controller;

import java.time.LocalDate;
import java.util.List;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.flock.domain.FlockStatus;
import com.example.poultry.flock.dto.request.CreateFlockDailyRecordRequest;
import com.example.poultry.flock.dto.request.CreateFlockEventRequest;
import com.example.poultry.flock.dto.request.CreateFlockRequest;
import com.example.poultry.flock.dto.request.UpdateFlockRequest;
import com.example.poultry.flock.dto.response.FlockDailyRecordResponse;
import com.example.poultry.flock.dto.response.FlockEventResponse;
import com.example.poultry.flock.dto.response.FlockResponse;
import com.example.poultry.flock.service.FlockService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/api/v1/flocks")
public class FlockController {

	private final FlockService flockService;

	public FlockController(FlockService flockService) {
		this.flockService = flockService;
	}

	@GetMapping
	public ApiResponse<PageResponse<FlockResponse>> listFlocks(@RequestParam(required = false) String houseId,
			@RequestParam(required = false) FlockStatus status, @RequestParam(required = false) String breedType,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "startDate", "createdAt"));
		return ApiResponse.ok(this.flockService.listFlocks(houseId, status, breedType, pageable));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<FlockResponse> createFlock(@Valid @RequestBody CreateFlockRequest request) {
		return ApiResponse.ok(this.flockService.createFlock(request));
	}

	@GetMapping("/{flockId}")
	public ApiResponse<FlockResponse> getFlock(@PathVariable String flockId) {
		return ApiResponse.ok(this.flockService.getFlock(flockId));
	}

	@PatchMapping("/{flockId}")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<FlockResponse> updateFlock(@PathVariable String flockId,
			@Valid @RequestBody UpdateFlockRequest request) {
		return ApiResponse.ok(this.flockService.updateFlock(flockId, request));
	}

	@PostMapping("/{flockId}/daily-records")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<FlockDailyRecordResponse> addDailyRecord(@PathVariable String flockId,
			@Valid @RequestBody CreateFlockDailyRecordRequest request) {
		return ApiResponse.ok(this.flockService.addDailyRecord(flockId, request));
	}

	@GetMapping("/{flockId}/daily-records")
	public ApiResponse<List<FlockDailyRecordResponse>> listDailyRecords(@PathVariable String flockId,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
		return ApiResponse.ok(this.flockService.listDailyRecords(flockId, from, to));
	}

	@PostMapping("/{flockId}/events")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<FlockEventResponse> addFlockEvent(@PathVariable String flockId,
			@Valid @RequestBody CreateFlockEventRequest request) {
		return ApiResponse.ok(this.flockService.addFlockEvent(flockId, request));
	}

	@GetMapping("/{flockId}/events")
	public ApiResponse<List<FlockEventResponse>> listFlockEvents(@PathVariable String flockId) {
		return ApiResponse.ok(this.flockService.listFlockEvents(flockId));
	}

	@PostMapping("/{flockId}/complete")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<FlockResponse> completeFlock(@PathVariable String flockId) {
		return ApiResponse.ok(this.flockService.completeFlock(flockId));
	}

}
