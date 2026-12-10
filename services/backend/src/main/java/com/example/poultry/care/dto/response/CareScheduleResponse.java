package com.example.poultry.care.dto.response;

import java.time.Instant;

import com.example.poultry.care.domain.CareFrequency;
import com.example.poultry.care.domain.CareScheduleEntity;
import com.example.poultry.care.domain.CareScheduleStatus;
import com.example.poultry.care.domain.CareSourceType;
import com.example.poultry.care.domain.CareType;

public record CareScheduleResponse(String id, String flockId, String title, CareType type, Instant scheduledAt,
		CareFrequency frequency, String assignee, String description, CareScheduleStatus status,
		CareSourceType sourceType, Instant createdAt, Instant updatedAt) {

	public static CareScheduleResponse from(CareScheduleEntity entity) {
		return new CareScheduleResponse(entity.getId(), entity.getFlockId(), entity.getTitle(), entity.getCareType(),
				entity.getScheduledAt(), entity.getFrequency(), entity.getAssigneeId(), entity.getDescription(),
				entity.getStatus(), entity.getSourceType(), entity.getCreatedAt(), entity.getUpdatedAt());
	}

}
