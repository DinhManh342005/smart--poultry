package com.example.poultry.alert.controller;

import java.time.Instant;

import com.example.poultry.alert.domain.AlertSeverity;
import com.example.poultry.alert.domain.AlertStatus;
import com.example.poultry.alert.dto.request.AcknowledgeAlertRequest;
import com.example.poultry.alert.dto.request.UpdateAlertStatusRequest;
import com.example.poultry.alert.dto.response.AlertResponse;
import com.example.poultry.alert.service.AlertService;
import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.SecurityUtils;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/alerts")
public class AlertController {

	private final AlertService alertService;

	public AlertController(AlertService alertService) {
		this.alertService = alertService;
	}

	@GetMapping
	public ApiResponse<PageResponse<AlertResponse>> listAlerts(@RequestParam(required = false) AlertStatus status,
			@RequestParam(required = false) AlertSeverity severity, @RequestParam(required = false) String houseId,
			@RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
		return ApiResponse.ok(this.alertService.listAlerts(status, severity, houseId, from, to, pageable));
	}

	@GetMapping("/{alertId}")
	public ApiResponse<AlertResponse> getAlert(@PathVariable String alertId) {
		return ApiResponse.ok(this.alertService.getAlert(alertId));
	}

	@PostMapping("/{alertId}/acknowledge")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<AlertResponse> acknowledgeAlert(@PathVariable String alertId,
			@RequestBody(required = false) @Valid AcknowledgeAlertRequest request) {
		String actorId = SecurityUtils.requireCurrentUser().userId();
		return ApiResponse.ok(this.alertService.acknowledgeAlert(alertId, actorId));
	}

	@PostMapping("/{alertId}/status")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<AlertResponse> updateAlertStatus(@PathVariable String alertId,
			@Valid @RequestBody UpdateAlertStatusRequest request) {
		String actorId = SecurityUtils.requireCurrentUser().userId();
		return ApiResponse.ok(this.alertService.updateAlertStatus(alertId, request.status(), actorId));
	}

}
