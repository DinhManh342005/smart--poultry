package com.example.poultry.iot.dto.request;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.iot.domain.CommandAckStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AckDeviceCommandRequest(@NotNull CommandAckStatus status, Map<String, Object> actualState,
		@Size(max = 500) String failureReason, Instant executedAt) {

}
