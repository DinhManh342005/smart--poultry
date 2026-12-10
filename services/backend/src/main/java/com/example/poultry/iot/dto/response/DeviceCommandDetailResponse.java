package com.example.poultry.iot.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.iot.domain.CommandSourceMode;
import com.example.poultry.iot.domain.CommandStatus;
import com.example.poultry.iot.domain.CommandType;
import com.example.poultry.iot.domain.DeviceCommandEntity;

public record DeviceCommandDetailResponse(String commandId, String deviceId, CommandType commandType,
		Map<String, Object> desiredState, CommandSourceMode sourceMode, String idempotencyKey, String actorId,
		CommandStatus status, Instant issuedAt, Instant sentAt, Instant acknowledgedAt, Instant failedAt,
		String failureReason, Map<String, Object> actualState) {

	public static DeviceCommandDetailResponse from(DeviceCommandEntity entity) {
		return new DeviceCommandDetailResponse(entity.getId(), entity.getDeviceId(), entity.getCommandType(),
				entity.getDesiredState(), entity.getSourceMode(), entity.getIdempotencyKey(), entity.getActorId(),
				entity.getStatus(), entity.getIssuedAt(), entity.getSentAt(), entity.getAcknowledgedAt(),
				entity.getFailedAt(), entity.getFailureReason(), entity.getActualState());
	}

}
