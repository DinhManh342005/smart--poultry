package com.example.poultry.aiintegration.domain;

import java.time.Instant;
import java.util.Map;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "analysis_jobs")
public class AnalysisJobEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "media_id", length = 36, nullable = false, updatable = false)
	private String mediaId;

	@Enumerated(EnumType.STRING)
	@Column(name = "task_type", length = 50, nullable = false, updatable = false)
	private AnalysisTaskType taskType;

	@Column(name = "model_name", length = 100)
	private String modelName;

	@Column(name = "model_version", length = 100)
	private String modelVersion;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "parameters", columnDefinition = "json")
	private Map<String, Object> parameters;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", length = 20, nullable = false)
	private AnalysisJobStatus status = AnalysisJobStatus.QUEUED;

	@Column(name = "priority", nullable = false)
	private int priority = 5;

	@Column(name = "error_message", columnDefinition = "text")
	private String errorMessage;

	@Column(name = "started_at")
	private Instant startedAt;

	@Column(name = "completed_at")
	private Instant completedAt;

	@Column(name = "created_by", length = 36, updatable = false)
	private String createdBy;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected AnalysisJobEntity() {
	}

	public AnalysisJobEntity(String id, String mediaId, AnalysisTaskType taskType, String modelName,
			String modelVersion, Map<String, Object> parameters, String createdBy) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.mediaId = Objects.requireNonNull(mediaId, "mediaId must not be null");
		this.taskType = Objects.requireNonNull(taskType, "taskType must not be null");
		this.modelName = modelName;
		this.modelVersion = modelVersion;
		this.parameters = parameters;
		this.status = AnalysisJobStatus.QUEUED;
		this.priority = 5;
		this.createdBy = createdBy;
	}

	@PrePersist
	void onCreate() {
		Instant now = Instant.now();
		if (this.createdAt == null) {
			this.createdAt = now;
		}
		this.updatedAt = now;
	}

	@PreUpdate
	void onUpdate() {
		this.updatedAt = Instant.now();
	}

	public void markRunning(Instant now) {
		this.status = AnalysisJobStatus.RUNNING;
		this.startedAt = now;
		this.errorMessage = null;
	}

	public void markSucceeded(String resolvedModelName, String resolvedModelVersion, Instant now) {
		this.status = AnalysisJobStatus.SUCCEEDED;
		if (resolvedModelName != null && !resolvedModelName.isBlank()) {
			this.modelName = resolvedModelName;
		}
		if (resolvedModelVersion != null && !resolvedModelVersion.isBlank()) {
			this.modelVersion = resolvedModelVersion;
		}
		this.completedAt = now;
		this.errorMessage = null;
	}

	public void markFailed(String reason, Instant now) {
		this.status = AnalysisJobStatus.FAILED;
		this.errorMessage = reason;
		this.completedAt = now;
	}

	public String getId() {
		return this.id;
	}

	public String getMediaId() {
		return this.mediaId;
	}

	public AnalysisTaskType getTaskType() {
		return this.taskType;
	}

	public String getModelName() {
		return this.modelName;
	}

	public String getModelVersion() {
		return this.modelVersion;
	}

	public Map<String, Object> getParameters() {
		return this.parameters;
	}

	public AnalysisJobStatus getStatus() {
		return this.status;
	}

	public int getPriority() {
		return this.priority;
	}

	public String getErrorMessage() {
		return this.errorMessage;
	}

	public Instant getStartedAt() {
		return this.startedAt;
	}

	public Instant getCompletedAt() {
		return this.completedAt;
	}

	public String getCreatedBy() {
		return this.createdBy;
	}

	public Instant getCreatedAt() {
		return this.createdAt;
	}

	public Instant getUpdatedAt() {
		return this.updatedAt;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		AnalysisJobEntity that = (AnalysisJobEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
