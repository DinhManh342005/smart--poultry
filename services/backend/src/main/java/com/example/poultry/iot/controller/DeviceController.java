package com.example.poultry.iot.controller;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.iot.domain.DeviceStatus;
import com.example.poultry.iot.dto.request.CreateDeviceRequest;
import com.example.poultry.iot.dto.request.UpdateDeviceRequest;
import com.example.poultry.iot.dto.response.DeviceResponse;
import com.example.poultry.iot.service.DeviceService;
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
@RequestMapping("/api/v1/devices")
public class DeviceController {

	private final DeviceService deviceService;

	public DeviceController(DeviceService deviceService) {
		this.deviceService = deviceService;
	}

	@GetMapping
	public ApiResponse<PageResponse<DeviceResponse>> listDevices(@RequestParam(required = false) String houseId,
			@RequestParam(required = false) DeviceStatus status, @RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
		return ApiResponse.ok(this.deviceService.listDevices(houseId, status, pageable));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<DeviceResponse> registerDevice(@Valid @RequestBody CreateDeviceRequest request) {
		return ApiResponse.ok(this.deviceService.registerDevice(request));
	}

	@GetMapping("/{deviceId}")
	public ApiResponse<DeviceResponse> getDevice(@PathVariable String deviceId) {
		return ApiResponse.ok(this.deviceService.getDevice(deviceId));
	}

	@PatchMapping("/{deviceId}")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<DeviceResponse> updateDevice(@PathVariable String deviceId,
			@Valid @RequestBody UpdateDeviceRequest request) {
		return ApiResponse.ok(this.deviceService.updateDevice(deviceId, request));
	}

}
