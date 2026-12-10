package com.example.poultry.iot.controller;

import java.time.Instant;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.iot.domain.SensorMetric;
import com.example.poultry.iot.dto.response.LatestHouseSensorsResponse;
import com.example.poultry.iot.dto.response.SensorReadingResponse;
import com.example.poultry.iot.service.TelemetryService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/houses/{houseId}/sensors")
public class HouseSensorController {

	private final TelemetryService telemetryService;

	public HouseSensorController(TelemetryService telemetryService) {
		this.telemetryService = telemetryService;
	}

	@GetMapping("/latest")
	public ApiResponse<LatestHouseSensorsResponse> getLatestSensors(@PathVariable String houseId) {
		return ApiResponse.ok(this.telemetryService.getLatestHouseSensors(houseId));
	}

	@GetMapping("/history")
	public ApiResponse<PageResponse<SensorReadingResponse>> getSensorHistory(@PathVariable String houseId,
			@RequestParam(required = false) SensorMetric metric, @RequestParam(required = false) String zoneId,
			@RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "50") @Min(1) @Max(200) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "measuredAt"));
		return ApiResponse.ok(this.telemetryService.getHouseSensorHistory(houseId, metric, zoneId, from, to, pageable));
	}

}
