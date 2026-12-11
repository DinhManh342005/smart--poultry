package com.example.poultry.control.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.control.domain.ControlPolicyEntity;

public record ControlPolicyResponse(String id, String houseId, String name, int version, Map<String, Object> config,
		boolean active, Map<String, Object> safetyBounds, String createdBy, Instant createdAt, Instant updatedAt) {

	public static ControlPolicyResponse from(ControlPolicyEntity entity) {
		return new ControlPolicyResponse(entity.getId(), entity.getHouseId(), entity.getName(), entity.getVersion(),
				entity.getConfig(), entity.isActive(), entity.getSafetyBounds(), entity.getCreatedBy(),
				entity.getCreatedAt(), entity.getUpdatedAt());
	}

}
