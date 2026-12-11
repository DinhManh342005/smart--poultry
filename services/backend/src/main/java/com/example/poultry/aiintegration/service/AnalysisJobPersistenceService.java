package com.example.poultry.aiintegration.service;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import com.example.poultry.aiintegration.domain.AnalysisJobEntity;
import com.example.poultry.aiintegration.domain.AnalysisJobStatus;
import com.example.poultry.aiintegration.domain.AnalysisResultEntity;
import com.example.poultry.aiintegration.domain.AnalysisTaskType;
import com.example.poultry.aiintegration.dto.response.AnalysisJobResponse;
import com.example.poultry.aiintegration.dto.response.AnalysisResultResponse;
import com.example.poultry.aiintegration.repository.AnalysisJobRepository;
import com.example.poultry.aiintegration.repository.AnalysisResultRepository;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.util.UuidV7Generator;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnalysisJobPersistenceService {

	private final AnalysisJobRepository jobRepository;

	private final AnalysisResultRepository resultRepository;

	public AnalysisJobPersistenceService(AnalysisJobRepository jobRepository,
			AnalysisResultRepository resultRepository) {
		this.jobRepository = jobRepository;
		this.resultRepository = resultRepository;
	}

	@Transactional
	public AnalysisJobEntity createQueuedJob(String mediaId, AnalysisTaskType taskType, String modelName,
			String modelVersion, Map<String, Object> parameters, String actorId) {
		AnalysisJobEntity entity = new AnalysisJobEntity(UuidV7Generator.generate(), mediaId, taskType, modelName,
				modelVersion, parameters, actorId);
		return this.jobRepository.save(entity);
	}

	@Transactional
	public AnalysisJobEntity markJobRunning(String jobId) {
		AnalysisJobEntity entity = findJobOrThrow(jobId);
		entity.markRunning(Instant.now());
		return this.jobRepository.save(entity);
	}

	@Transactional
	public void completeJobSucceeded(String jobId, String modelName, String modelVersion, String resultSchemaVersion,
			Map<String, Object> camelCaseResult, String artifactStorageKey, List<Map<String, Object>> warnings) {
		AnalysisJobEntity job = findJobOrThrow(jobId);
		job.markSucceeded(modelName, modelVersion, Instant.now());
		this.jobRepository.save(job);

		AnalysisResultEntity result = new AnalysisResultEntity(UuidV7Generator.generate(), jobId, resultSchemaVersion,
				camelCaseResult, artifactStorageKey, warnings);
		this.resultRepository.save(result);
	}

	@Transactional
	public void markJobFailed(String jobId, String errorMessage) {
		this.jobRepository.findById(jobId).ifPresent(job -> {
			String safeReason = (errorMessage == null || errorMessage.isBlank()) ? "Vision inference failed"
					: (errorMessage.length() > 1000 ? errorMessage.substring(0, 1000) : errorMessage);
			job.markFailed(safeReason, Instant.now());
			this.jobRepository.save(job);
		});
	}

	@Transactional(readOnly = true)
	public AnalysisJobResponse getJob(String jobId) {
		return AnalysisJobResponse.from(findJobOrThrow(jobId));
	}

	@Transactional(readOnly = true)
	public List<AnalysisJobResponse> listRecentJobs(int limit) {
		return this.jobRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, Math.max(1, limit)))
			.stream()
			.map(AnalysisJobResponse::from)
			.toList();
	}

	@Transactional(readOnly = true)
	public AnalysisResultResponse getJobResult(String jobId) {
		AnalysisJobEntity job = findJobOrThrow(jobId);
		if (job.getStatus() != AnalysisJobStatus.SUCCEEDED) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Analysis result is not available while job status is " + job.getStatus());
		}
		AnalysisResultEntity result = this.resultRepository.findFirstByJobIdOrderByCreatedAtDesc(jobId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Analysis result not found"));
		return AnalysisResultResponse.from(result);
	}

	private AnalysisJobEntity findJobOrThrow(String jobId) {
		return this.jobRepository.findById(jobId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Analysis job not found"));
	}

}
