package com.example.poultry.reporting.controller;

import java.time.Instant;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.reporting.dto.response.ControlHistoryReportResponse;
import com.example.poultry.reporting.dto.response.DashboardSummaryResponse;
import com.example.poultry.reporting.dto.response.FlockReportResponse;
import com.example.poultry.reporting.dto.response.HouseEnvironmentReportResponse;
import com.example.poultry.reporting.service.ReportingService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1")
public class ReportingController {

	private final ReportingService reportingService;

	public ReportingController(ReportingService reportingService) {
		this.reportingService = reportingService;
	}

	@GetMapping("/dashboard/summary")
	public ApiResponse<DashboardSummaryResponse> getDashboardSummary() {
		return ApiResponse.ok(this.reportingService.getDashboardSummary());
	}

	@GetMapping("/reports/flocks/{flockId}")
	public ApiResponse<FlockReportResponse> getFlockReport(@PathVariable String flockId) {
		return ApiResponse.ok(this.reportingService.getFlockReport(flockId));
	}

	@GetMapping("/reports/houses/{houseId}/environment")
	public ApiResponse<HouseEnvironmentReportResponse> getHouseEnvironmentReport(@PathVariable String houseId,
			@RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to,
			@RequestParam(required = false) String zoneId) {
		return ApiResponse.ok(this.reportingService.getHouseEnvironmentReport(houseId, from, to, zoneId));
	}

	@GetMapping("/reports/control-history")
	public ApiResponse<ControlHistoryReportResponse> getControlHistory(@RequestParam(required = false) String houseId,
			@RequestParam(required = false) String deviceId, @RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return ApiResponse.ok(this.reportingService.getControlHistory(houseId, deviceId, PageRequest.of(page, size)));
	}

}
