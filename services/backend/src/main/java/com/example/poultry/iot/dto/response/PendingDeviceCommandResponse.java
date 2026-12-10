package com.example.poultry.iot.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.iot.domain.CommandSourceMode;
import com.example.poultry.iot.domain.CommandType;
import com.example.poultry.iot.domain.DeviceCommandEntity;

public record PendingDeviceCommandResponse(String commandId, CommandType commandType, Map<String, Object> desiredState,
		CommandSourceMode sourceMode, String idempotencyKey, Instant issuedAt) {

	public static PendingDeviceCommandResponse from(DeviceCommandEntity entity) {
		return new PendingDeviceCommandResponse(entity.getId(), entity.getCommandType(), entity.getDesiredState(),
				entity.getSourceMode(), entity.getIdempotencyKey(), entity.getIssuedAt());
	}

}
