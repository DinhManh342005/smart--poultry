package com.example.poultry.aiintegration.controller;

import com.example.poultry.aiintegration.dto.request.AnomalyAnalysisRequest;
import com.example.poultry.aiintegration.dto.request.CreateAnalysisJobRequest;
import com.example.poultry.aiintegration.dto.request.ForecastAnalysisRequest;
import com.example.poultry.aiintegration.dto.request.RiskEvaluationRequest;
import com.example.poultry.aiintegration.dto.response.AnalysisJobCreatedResponse;
import com.example.poultry.aiintegration.dto.response.AnalysisJobResponse;
import com.example.poultry.aiintegration.dto.response.AnalysisResultResponse;
import com.example.poultry.aiintegration.dto.response.AnomalyAnalysisResponse;
import com.example.poultry.aiintegration.dto.response.ForecastAnalysisResponse;
import com.example.poultry.aiintegration.dto.response.RiskEvaluationResponse;
import com.example.poultry.aiintegration.service.AiIntegrationService;
import com.example.poultry.common.response.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1")
public class AiIntegrationController {

	private final AiIntegrationService aiIntegrationService;

	public AiIntegrationController(AiIntegrationService aiIntegrationService) {
		this.aiIntegrationService = aiIntegrationService;
	}

	@PostMapping("/media/{mediaId}/analysis-jobs")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<AnalysisJobCreatedResponse> createAnalysisJob(@PathVariable String mediaId,
			@Valid @RequestBody CreateAnalysisJobRequest request) {
		return ApiResponse.ok(this.aiIntegrationService.createAnalysisJob(mediaId, request));
	}

	@GetMapping("/analysis-jobs/{jobId}")
	public ApiResponse<AnalysisJobResponse> getAnalysisJob(@PathVariable String jobId) {
		return ApiResponse.ok(this.aiIntegrationService.getAnalysisJob(jobId));
	}

	@GetMapping("/analysis-jobs/{jobId}/result")
	public ApiResponse<AnalysisResultResponse> getAnalysisJobResult(@PathVariable String jobId) {
		return ApiResponse.ok(this.aiIntegrationService.getAnalysisJobResult(jobId));
	}

	@PostMapping("/ai/anomaly-analysis")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<AnomalyAnalysisResponse> analyzeAnomaly(@Valid @RequestBody AnomalyAnalysisRequest request) {
		return ApiResponse.ok(this.aiIntegrationService.analyzeAnomaly(request));
	}

	@PostMapping("/ai/forecast")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<ForecastAnalysisResponse> forecastEnvironment(
			@Valid @RequestBody ForecastAnalysisRequest request) {
		return ApiResponse.ok(this.aiIntegrationService.forecastEnvironment(request));
	}

	@PostMapping("/ai/risk-evaluation")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<RiskEvaluationResponse> evaluateHouseRisk(@Valid @RequestBody RiskEvaluationRequest request) {
		return ApiResponse.ok(this.aiIntegrationService.evaluateHouseRisk(request));
	}

}
