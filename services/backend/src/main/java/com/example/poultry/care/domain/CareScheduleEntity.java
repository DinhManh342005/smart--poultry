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
@Table(name = "care_schedules")
public class CareScheduleEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "flock_id", length = 36, nullable = false, updatable = false)
	private String flockId;

	@Column(name = "title", length = 255, nullable = false)
	private String title;

	@Enumerated(EnumType.STRING)
	@Column(name = "care_type", length = 50, nullable = false)
	private CareType careType;

	@Column(name = "scheduled_at", nullable = false)
	private Instant scheduledAt;

	@Enumerated(EnumType.STRING)
	@Column(name = "frequency", length = 50)
	private CareFrequency frequency = CareFrequency.ONCE;

	@Column(name = "assignee_id", length = 36)
	private String assigneeId;

	@Column(name = "description", columnDefinition = "text")
	private String description;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", length = 20, nullable = false)
	private CareScheduleStatus status = CareScheduleStatus.PENDING;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false)
	private CareSourceType sourceType = CareSourceType.MANUAL_ENTRY;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected CareScheduleEntity() {
	}

	public CareScheduleEntity(String id, String flockId, String title, CareType careType, Instant scheduledAt,
			CareFrequency frequency, String assigneeId, String description, CareSourceType sourceType) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.flockId = Objects.requireNonNull(flockId, "flockId must not be null");
		this.title = Objects.requireNonNull(title, "title must not be null");
		this.careType = Objects.requireNonNull(careType, "careType must not be null");
		this.scheduledAt = Objects.requireNonNull(scheduledAt, "scheduledAt must not be null");
		this.frequency = frequency == null ? CareFrequency.ONCE : frequency;
		this.assigneeId = assigneeId;
		this.description = description;
		this.status = CareScheduleStatus.PENDING;
		this.sourceType = sourceType == null ? CareSourceType.MANUAL_ENTRY : sourceType;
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

	public void applyCompletionOutcome(CareResult result) {
		if (result == CareResult.SUCCESS) {
			if (this.frequency == null || this.frequency == CareFrequency.ONCE) {
				this.status = CareScheduleStatus.COMPLETED;
			}
			else {
				this.status = CareScheduleStatus.IN_PROGRESS;
			}
		}
		else if (result == CareResult.PARTIAL) {
			this.status = CareScheduleStatus.IN_PROGRESS;
		}
	}

	public String getId() {
		return this.id;
	}

	public String getFlockId() {
		return this.flockId;
	}

	public String getTitle() {
		return this.title;
	}

	public CareType getCareType() {
		return this.careType;
	}

	public Instant getScheduledAt() {
		return this.scheduledAt;
	}

	public CareFrequency getFrequency() {
		return this.frequency;
	}

	public String getAssigneeId() {
		return this.assigneeId;
	}

	public String getDescription() {
		return this.description;
	}

	public CareScheduleStatus getStatus() {
		return this.status;
	}

	public CareSourceType getSourceType() {
		return this.sourceType;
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
		CareScheduleEntity that = (CareScheduleEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
