package com.example.poultry.aiintegration.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import com.example.poultry.aiintegration.domain.AnalysisResultEntity;

public record AnalysisResultResponse(String jobId, String resultSchemaVersion, Map<String, Object> result,
		List<Map<String, Object>> warnings, String artifactStorageKey, Instant createdAt) {

	public static AnalysisResultResponse from(AnalysisResultEntity entity) {
		return new AnalysisResultResponse(entity.getJobId(), entity.getResultSchemaVersion(), entity.getResult(),
				entity.getWarnings(), entity.getArtifactStorageKey(), entity.getCreatedAt());
	}

}
