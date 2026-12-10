package com.example.poultry.care.domain;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "care_records")
public class CareRecordEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "schedule_id", length = 36, nullable = false, updatable = false)
	private String scheduleId;

	@Column(name = "flock_id", length = 36, nullable = false, updatable = false)
	private String flockId;

	@Column(name = "completed_at", nullable = false, updatable = false)
	private Instant completedAt;

	@Enumerated(EnumType.STRING)
	@Column(name = "result", length = 20, nullable = false)
	private CareResult result;

	@Column(name = "notes", columnDefinition = "text")
	private String notes;

	@Column(name = "performed_by", length = 36, updatable = false)
	private String performedBy;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected CareRecordEntity() {
	}

	public CareRecordEntity(String id, String scheduleId, String flockId, Instant completedAt, CareResult result,
			String notes, String performedBy) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.scheduleId = Objects.requireNonNull(scheduleId, "scheduleId must not be null");
		this.flockId = Objects.requireNonNull(flockId, "flockId must not be null");
		this.completedAt = Objects.requireNonNull(completedAt, "completedAt must not be null");
		this.result = Objects.requireNonNull(result, "result must not be null");
		this.notes = notes;
		this.performedBy = performedBy;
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

	public String getId() {
		return this.id;
	}

	public String getScheduleId() {
		return this.scheduleId;
	}

	public String getFlockId() {
		return this.flockId;
	}

	public Instant getCompletedAt() {
		return this.completedAt;
	}

	public CareResult getResult() {
		return this.result;
	}

	public String getNotes() {
		return this.notes;
	}

	public String getPerformedBy() {
		return this.performedBy;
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
		CareRecordEntity that = (CareRecordEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
