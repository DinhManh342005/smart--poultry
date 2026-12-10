package com.example.poultry.flock.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "flocks")
public class FlockEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "house_id", length = 36, nullable = false, updatable = false)
	private String houseId;

	@Column(name = "code", length = 50, nullable = false, updatable = false)
	private String code;

	@Column(name = "breed_type", length = 100)
	private String breedType;

	@Column(name = "start_date", nullable = false)
	private LocalDate startDate;

	@Column(name = "initial_count", nullable = false)
	private int initialCount;

	@Column(name = "current_count", nullable = false)
	private int currentCount;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", length = 20, nullable = false)
	private FlockStatus status = FlockStatus.ACTIVE;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false)
	private FlockSourceType sourceType = FlockSourceType.MANUAL_ENTRY;

	@Column(name = "notes", columnDefinition = "text")
	private String notes;

	@Column(name = "completed_at")
	private Instant completedAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@Version
	@Column(name = "version", nullable = false)
	private long version;

	protected FlockEntity() {
	}

	public FlockEntity(String id, String houseId, String code, String breedType, LocalDate startDate, int initialCount,
			FlockSourceType sourceType, String notes) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.houseId = Objects.requireNonNull(houseId, "houseId must not be null");
		this.code = Objects.requireNonNull(code, "code must not be null");
		this.breedType = breedType;
		this.startDate = Objects.requireNonNull(startDate, "startDate must not be null");
		this.initialCount = initialCount;
		this.currentCount = initialCount;
		this.status = FlockStatus.ACTIVE;
		this.sourceType = sourceType == null ? FlockSourceType.MANUAL_ENTRY : sourceType;
		this.notes = notes;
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

	public int calculateAgeInDays(LocalDate referenceDate) {
		LocalDate effectiveDate = referenceDate == null ? LocalDate.now() : referenceDate;
		long days = ChronoUnit.DAYS.between(this.startDate, effectiveDate);
		return (int) Math.max(0L, days);
	}

	public void updateDetails(String breedType, FlockStatus newStatus, String notes) {
		if (breedType != null) {
			this.breedType = breedType;
		}
		if (newStatus != null) {
			this.status = newStatus;
			if (newStatus == FlockStatus.COMPLETED && this.completedAt == null) {
				this.completedAt = Instant.now();
			}
		}
		if (notes != null) {
			this.notes = notes;
		}
	}

	public void updateCurrentCount(int newCount) {
		this.currentCount = newCount;
	}

	public void complete(Instant completedTime) {
		this.status = FlockStatus.COMPLETED;
		this.completedAt = completedTime == null ? Instant.now() : completedTime;
	}

	public boolean isCompleted() {
		return this.status == FlockStatus.COMPLETED;
	}

	public String getId() {
		return this.id;
	}

	public String getHouseId() {
		return this.houseId;
	}

	public String getCode() {
		return this.code;
	}

	public String getBreedType() {
		return this.breedType;
	}

	public LocalDate getStartDate() {
		return this.startDate;
	}

	public int getInitialCount() {
		return this.initialCount;
	}

	public int getCurrentCount() {
		return this.currentCount;
	}

	public FlockStatus getStatus() {
		return this.status;
	}

	public FlockSourceType getSourceType() {
		return this.sourceType;
	}

	public String getNotes() {
		return this.notes;
	}

	public Instant getCompletedAt() {
		return this.completedAt;
	}

	public Instant getCreatedAt() {
		return this.createdAt;
	}

	public Instant getUpdatedAt() {
		return this.updatedAt;
	}

	public long getVersion() {
		return this.version;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		FlockEntity that = (FlockEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
