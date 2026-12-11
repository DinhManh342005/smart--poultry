package com.example.poultry.control.dto.response;

import java.time.Instant;

import com.example.poultry.control.domain.ControlModeEntity;
import com.example.poultry.control.domain.ControlModeType;

public record ControlModeResponse(String houseId, ControlModeType mode, String policyId, boolean enabled,
		String changedBy, Instant changedAt) {

	public static ControlModeResponse from(ControlModeEntity entity) {
		return new ControlModeResponse(entity.getHouseId(), entity.getMode(), entity.getPolicyId(), entity.isEnabled(),
				entity.getChangedBy(), entity.getChangedAt());
	}

	public static ControlModeResponse defaultManual(String houseId) {
		return new ControlModeResponse(houseId, ControlModeType.MANUAL, null, true, null, null);
	}

}
