package com.example.poultry.aiintegration.dto.response;

import java.time.Instant;

import com.example.poultry.aiintegration.domain.AnalysisJobEntity;
import com.example.poultry.aiintegration.domain.AnalysisJobStatus;
import com.example.poultry.aiintegration.domain.AnalysisTaskType;

public record AnalysisJobCreatedResponse(String jobId, AnalysisJobStatus status, AnalysisTaskType taskType,
		Instant createdAt) {

	public static AnalysisJobCreatedResponse from(AnalysisJobEntity entity) {
		return new AnalysisJobCreatedResponse(entity.getId(), entity.getStatus(), entity.getTaskType(),
				entity.getCreatedAt());
	}

}
