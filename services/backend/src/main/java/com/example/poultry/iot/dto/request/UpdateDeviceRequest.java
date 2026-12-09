package com.example.poultry.iot.dto.request;

import java.util.Map;

import com.example.poultry.iot.domain.DeviceProtocol;
import com.example.poultry.iot.domain.DeviceStatus;
import jakarta.validation.constraints.Size;

public record UpdateDeviceRequest(@Size(max = 36) String houseId, @Size(max = 50) String zoneId,
		DeviceProtocol protocol, @Size(max = 50) String firmwareVersion, DeviceStatus status,
		Map<String, Object> configuration) {

}
