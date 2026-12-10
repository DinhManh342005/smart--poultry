package com.example.poultry.iot.dto.response;

import java.time.Instant;

import com.example.poultry.iot.domain.CommandStatus;
import com.example.poultry.iot.domain.DeviceCommandEntity;

public record CommandCreatedResponse(String commandId, CommandStatus status, Instant issuedAt) {

	public static CommandCreatedResponse from(DeviceCommandEntity entity) {
		return new CommandCreatedResponse(entity.getId(), entity.getStatus(), entity.getIssuedAt());
	}

}
