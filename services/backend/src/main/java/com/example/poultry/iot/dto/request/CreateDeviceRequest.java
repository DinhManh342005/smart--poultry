package com.example.poultry.iot.dto.request;

import java.util.Map;

import com.example.poultry.iot.domain.DeviceProtocol;
import com.example.poultry.iot.domain.DeviceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateDeviceRequest(@NotBlank @Size(max = 36) String houseId, @Size(max = 50) String zoneId,
		@NotBlank @Size(max = 100) String deviceCode, @NotNull DeviceType deviceType, DeviceProtocol protocol,
		@Size(max = 50) String firmwareVersion, Map<String, Object> configuration) {

}
