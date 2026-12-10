package com.example.poultry.care.dto.response;

import java.time.Instant;

import com.example.poultry.care.domain.CareRecordEntity;
import com.example.poultry.care.domain.CareResult;

public record CareRecordResponse(String id, String scheduleId, String flockId, Instant completedAt, CareResult result,
		String note, String performedBy, Instant createdAt) {

	public static CareRecordResponse from(CareRecordEntity entity) {
		return new CareRecordResponse(entity.getId(), entity.getScheduleId(), entity.getFlockId(),
				entity.getCompletedAt(), entity.getResult(), entity.getNotes(), entity.getPerformedBy(),
				entity.getCreatedAt());
	}

}
