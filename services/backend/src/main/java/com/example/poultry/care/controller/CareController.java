package com.example.poultry.care.controller;

import java.time.LocalDate;
import java.util.List;

import com.example.poultry.care.domain.CareScheduleStatus;
import com.example.poultry.care.dto.request.CreateCareRecordRequest;
import com.example.poultry.care.dto.request.CreateCareScheduleRequest;
import com.example.poultry.care.dto.request.CreateFeedRecordRequest;
import com.example.poultry.care.dto.request.CreateFeedTypeRequest;
import com.example.poultry.care.dto.request.CreateVaccinationRequest;
import com.example.poultry.care.dto.request.CreateWaterRecordRequest;
import com.example.poultry.care.dto.response.CareRecordResponse;
import com.example.poultry.care.dto.response.CareScheduleResponse;
import com.example.poultry.care.dto.response.FeedRecordResponse;
import com.example.poultry.care.dto.response.FeedTypeResponse;
import com.example.poultry.care.dto.response.VaccinationResponse;
import com.example.poultry.care.dto.response.WaterRecordResponse;
import com.example.poultry.care.service.CareService;
import com.example.poultry.common.response.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1")
public class CareController {

	private final CareService careService;

	public CareController(CareService careService) {
		this.careService = careService;
	}

	@GetMapping("/feed-types")
	public ApiResponse<List<FeedTypeResponse>> listFeedTypes(@RequestParam(defaultValue = "true") boolean activeOnly) {
		return ApiResponse.ok(this.careService.listFeedTypes(activeOnly));
	}

	@PostMapping("/feed-types")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<FeedTypeResponse> createFeedType(@Valid @RequestBody CreateFeedTypeRequest request) {
		return ApiResponse.ok(this.careService.createFeedType(request));
	}

	@PostMapping("/flocks/{flockId}/feed-records")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<FeedRecordResponse> addFeedRecord(@PathVariable String flockId,
			@Valid @RequestBody CreateFeedRecordRequest request) {
		return ApiResponse.ok(this.careService.addFeedRecord(flockId, request));
	}

	@GetMapping("/flocks/{flockId}/feed-records")
	public ApiResponse<List<FeedRecordResponse>> listFeedRecords(@PathVariable String flockId,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
		return ApiResponse.ok(this.careService.listFeedRecords(flockId, from, to));
	}

	@PostMapping("/flocks/{flockId}/water-records")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<WaterRecordResponse> addWaterRecord(@PathVariable String flockId,
			@Valid @RequestBody CreateWaterRecordRequest request) {
		return ApiResponse.ok(this.careService.addWaterRecord(flockId, request));
	}

	@GetMapping("/flocks/{flockId}/water-records")
	public ApiResponse<List<WaterRecordResponse>> listWaterRecords(@PathVariable String flockId,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
		return ApiResponse.ok(this.careService.listWaterRecords(flockId, from, to));
	}

	@PostMapping("/flocks/{flockId}/care-schedules")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<CareScheduleResponse> createCareSchedule(@PathVariable String flockId,
			@Valid @RequestBody CreateCareScheduleRequest request) {
		return ApiResponse.ok(this.careService.createCareSchedule(flockId, request));
	}

	@GetMapping("/flocks/{flockId}/care-schedules")
	public ApiResponse<List<CareScheduleResponse>> listCareSchedules(@PathVariable String flockId,
			@RequestParam(required = false) CareScheduleStatus status) {
		return ApiResponse.ok(this.careService.listCareSchedules(flockId, status));
	}

	@PostMapping("/care-schedules/{scheduleId}/records")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<CareRecordResponse> completeCareSchedule(@PathVariable String scheduleId,
			@Valid @RequestBody CreateCareRecordRequest request) {
		return ApiResponse.ok(this.careService.completeCareSchedule(scheduleId, request));
	}

	@GetMapping("/flocks/{flockId}/care-records")
	public ApiResponse<List<CareRecordResponse>> listCareRecords(@PathVariable String flockId) {
		return ApiResponse.ok(this.careService.listCareRecords(flockId));
	}

	@PostMapping("/flocks/{flockId}/vaccinations")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<VaccinationResponse> addVaccination(@PathVariable String flockId,
			@Valid @RequestBody CreateVaccinationRequest request) {
		return ApiResponse.ok(this.careService.addVaccination(flockId, request));
	}

	@GetMapping("/flocks/{flockId}/vaccinations")
	public ApiResponse<List<VaccinationResponse>> listVaccinations(@PathVariable String flockId) {
		return ApiResponse.ok(this.careService.listVaccinations(flockId));
	}

}
