package com.example.poultry.control.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.control.domain.ControlDecisionEntity;
import com.example.poultry.control.domain.ControlModeType;
import com.example.poultry.control.domain.ControlTriggerType;

public record ControlDecisionResponse(String id, String houseId, String policyId, ControlModeType mode,
		ControlTriggerType triggerType, Map<String, Object> inputData, Map<String, Object> decision, boolean executed,
		String commandId, Instant createdAt) {

	public static ControlDecisionResponse from(ControlDecisionEntity entity) {
		return new ControlDecisionResponse(entity.getId(), entity.getHouseId(), entity.getPolicyId(), entity.getMode(),
				entity.getTriggerType(), entity.getInputData(), entity.getDecision(), entity.isExecuted(),
				entity.getCommandId(), entity.getCreatedAt());
	}

}
