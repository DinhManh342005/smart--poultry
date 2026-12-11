package com.example.poultry.aiintegration.dto.request;

import java.util.Map;

import com.example.poultry.aiintegration.domain.AnalysisTaskType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateAnalysisJobRequest(@NotNull AnalysisTaskType taskType, @Size(max = 100) String modelName,
		@Size(max = 100) String modelVersion, Map<String, Object> parameters) {

}
