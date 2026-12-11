package com.example.poultry.aiintegration.domain;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "analysis_results")
public class AnalysisResultEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "job_id", length = 36, nullable = false, updatable = false)
	private String jobId;

	@Column(name = "result_schema_version", length = 20, nullable = false, updatable = false)
	private String resultSchemaVersion = "1.0";

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "result", columnDefinition = "json", nullable = false, updatable = false)
	private Map<String, Object> result;

	@Column(name = "artifact_storage_key", length = 500, updatable = false)
	private String artifactStorageKey;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "warnings", columnDefinition = "json", updatable = false)
	private List<Map<String, Object>> warnings;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected AnalysisResultEntity() {
	}

	public AnalysisResultEntity(String id, String jobId, String resultSchemaVersion, Map<String, Object> result,
			String artifactStorageKey, List<Map<String, Object>> warnings) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.jobId = Objects.requireNonNull(jobId, "jobId must not be null");
		this.resultSchemaVersion = (resultSchemaVersion == null || resultSchemaVersion.isBlank()) ? "1.0"
				: resultSchemaVersion;
		this.result = Objects.requireNonNull(result, "result must not be null");
		this.artifactStorageKey = artifactStorageKey;
		this.warnings = warnings == null ? List.of() : warnings;
	}

	@PrePersist
	void onCreate() {
		if (this.createdAt == null) {
			this.createdAt = Instant.now();
		}
	}

	public String getId() {
		return this.id;
	}

	public String getJobId() {
		return this.jobId;
	}

	public String getResultSchemaVersion() {
		return this.resultSchemaVersion;
	}

	public Map<String, Object> getResult() {
		return this.result;
	}

	public String getArtifactStorageKey() {
		return this.artifactStorageKey;
	}

	public List<Map<String, Object>> getWarnings() {
		return this.warnings;
	}

	public Instant getCreatedAt() {
		return this.createdAt;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		AnalysisResultEntity that = (AnalysisResultEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
