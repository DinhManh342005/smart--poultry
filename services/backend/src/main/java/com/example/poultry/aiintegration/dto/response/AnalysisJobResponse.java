package com.example.poultry.aiintegration.dto.response;

import java.time.Instant;

import com.example.poultry.aiintegration.domain.AnalysisJobEntity;
import com.example.poultry.aiintegration.domain.AnalysisJobStatus;
import com.example.poultry.aiintegration.domain.AnalysisTaskType;

public record AnalysisJobResponse(String id, String mediaId, AnalysisTaskType taskType, AnalysisJobStatus status,
		String modelName, String modelVersion, Instant startedAt, Instant completedAt, String error,
		Instant createdAt) {

	public static AnalysisJobResponse from(AnalysisJobEntity entity) {
		return new AnalysisJobResponse(entity.getId(), entity.getMediaId(), entity.getTaskType(), entity.getStatus(),
				entity.getModelName(), entity.getModelVersion(), entity.getStartedAt(), entity.getCompletedAt(),
				entity.getErrorMessage(), entity.getCreatedAt());
	}

}
