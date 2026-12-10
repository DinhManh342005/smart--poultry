package com.example.poultry.iot.controller;

import java.util.List;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.iot.dto.request.AckDeviceCommandRequest;
import com.example.poultry.iot.dto.request.CreateDeviceCommandRequest;
import com.example.poultry.iot.dto.response.CommandAckResponse;
import com.example.poultry.iot.dto.response.CommandCreatedResponse;
import com.example.poultry.iot.dto.response.DeviceCommandDetailResponse;
import com.example.poultry.iot.dto.response.PendingDeviceCommandResponse;
import com.example.poultry.iot.service.DeviceCommandService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/devices/{deviceId}/commands")
public class DeviceCommandController {

	private final DeviceCommandService deviceCommandService;

	public DeviceCommandController(DeviceCommandService deviceCommandService) {
		this.deviceCommandService = deviceCommandService;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<CommandCreatedResponse> createCommand(@PathVariable String deviceId,
			@RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKeyHeader,
			@Valid @RequestBody CreateDeviceCommandRequest request) {
		String actorId = SecurityUtils.requireCurrentUser().userId();
		return ApiResponse
			.ok(this.deviceCommandService.createCommand(deviceId, request, idempotencyKeyHeader, actorId));
	}

	@GetMapping
	public ApiResponse<PageResponse<DeviceCommandDetailResponse>> listCommands(@PathVariable String deviceId,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return ApiResponse.ok(this.deviceCommandService.listDeviceCommands(deviceId, PageRequest.of(page, size)));
	}

	@GetMapping("/pending")
	public ApiResponse<List<PendingDeviceCommandResponse>> pollPendingCommands(@PathVariable String deviceId,
			@RequestHeader(name = "X-Device-Token", required = false) String deviceToken) {
		return ApiResponse.ok(this.deviceCommandService.pollPendingCommands(deviceId, deviceToken));
	}

	@PostMapping("/{commandId}/ack")
	public ApiResponse<CommandAckResponse> acknowledgeCommand(@PathVariable String deviceId,
			@PathVariable String commandId,
			@RequestHeader(name = "X-Device-Token", required = false) String deviceToken,
			@Valid @RequestBody AckDeviceCommandRequest request) {
		return ApiResponse.ok(this.deviceCommandService.acknowledgeCommand(deviceId, commandId, request, deviceToken));
	}

}
