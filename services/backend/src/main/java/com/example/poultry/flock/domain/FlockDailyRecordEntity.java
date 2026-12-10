package com.example.poultry.flock.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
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
@Table(name = "flock_daily_records")
public class FlockDailyRecordEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "flock_id", length = 36, nullable = false, updatable = false)
	private String flockId;

	@Column(name = "record_date", nullable = false, updatable = false)
	private LocalDate recordDate;

	@Column(name = "age_in_days", nullable = false)
	private int ageInDays;

	@Column(name = "current_count", nullable = false)
	private int currentCount;

	@Column(name = "average_weight_g", precision = 10, scale = 2)
	private BigDecimal averageWeightG;

	@Column(name = "feed_amount_kg", precision = 10, scale = 3)
	private BigDecimal feedAmountKg;

	@Column(name = "water_amount_l", precision = 10, scale = 3)
	private BigDecimal waterAmountL;

	@Column(name = "mortality_count", nullable = false)
	private int mortalityCount;

	@Column(name = "cull_count", nullable = false)
	private int cullCount;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false)
	private FlockSourceType sourceType = FlockSourceType.MANUAL_ENTRY;

	@Column(name = "notes", columnDefinition = "text")
	private String notes;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected FlockDailyRecordEntity() {
	}

	public FlockDailyRecordEntity(String id, String flockId, LocalDate recordDate, int ageInDays, int currentCount,
			BigDecimal averageWeightG, BigDecimal feedAmountKg, BigDecimal waterAmountL, int mortalityCount,
			int cullCount, FlockSourceType sourceType, String notes) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.flockId = Objects.requireNonNull(flockId, "flockId must not be null");
		this.recordDate = Objects.requireNonNull(recordDate, "recordDate must not be null");
		this.ageInDays = ageInDays;
		this.currentCount = currentCount;
		this.averageWeightG = averageWeightG;
		this.feedAmountKg = feedAmountKg;
		this.waterAmountL = waterAmountL;
		this.mortalityCount = mortalityCount;
		this.cullCount = cullCount;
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

	public String getId() {
		return this.id;
	}

	public String getFlockId() {
		return this.flockId;
	}

	public LocalDate getRecordDate() {
		return this.recordDate;
	}

	public int getAgeInDays() {
		return this.ageInDays;
	}

	public int getCurrentCount() {
		return this.currentCount;
	}

	public BigDecimal getAverageWeightG() {
		return this.averageWeightG;
	}

	public BigDecimal getFeedAmountKg() {
		return this.feedAmountKg;
	}

	public BigDecimal getWaterAmountL() {
		return this.waterAmountL;
	}

	public int getMortalityCount() {
		return this.mortalityCount;
	}

	public int getCullCount() {
		return this.cullCount;
	}

	public FlockSourceType getSourceType() {
		return this.sourceType;
	}

	public String getNotes() {
		return this.notes;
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
		FlockDailyRecordEntity that = (FlockDailyRecordEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
