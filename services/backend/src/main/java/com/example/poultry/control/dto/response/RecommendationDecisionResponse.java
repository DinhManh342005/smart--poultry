package com.example.poultry.control.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.iot.domain.CommandStatus;
import com.example.poultry.iot.domain.CommandType;

public record RecommendationDecisionResponse(String recommendationId, String houseId, String status, boolean executed,
		String commandId, CommandStatus commandStatus, String deviceId, CommandType commandType,
		Map<String, Object> desiredState, Instant decidedAt) {

}
