package com.example.poultry.iot.dto.request;

import java.util.Map;

import com.example.poultry.iot.domain.CommandSourceMode;
import com.example.poultry.iot.domain.CommandType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateDeviceCommandRequest(@NotNull CommandType commandType, Map<String, Object> desiredState,
		@NotNull CommandSourceMode sourceMode, @Size(max = 100) String idempotencyKey) {

}
