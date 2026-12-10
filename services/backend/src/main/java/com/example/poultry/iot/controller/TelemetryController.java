package com.example.poultry.iot.controller;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.iot.dto.request.IngestTelemetryRequest;
import com.example.poultry.iot.dto.response.IngestTelemetryResponse;
import com.example.poultry.iot.service.TelemetryService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/iot/telemetry")
public class TelemetryController {

	private final TelemetryService telemetryService;

	public TelemetryController(TelemetryService telemetryService) {
		this.telemetryService = telemetryService;
	}

	@PostMapping
	public ApiResponse<IngestTelemetryResponse> ingestTelemetry(
			@RequestHeader(name = "X-Device-Token", required = false) String deviceToken,
			@Valid @RequestBody IngestTelemetryRequest request) {
		return ApiResponse.ok(this.telemetryService.ingestTelemetry(request, deviceToken));
	}

}
