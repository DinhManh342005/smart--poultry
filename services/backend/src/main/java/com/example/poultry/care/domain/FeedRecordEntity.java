package com.example.poultry.care.domain;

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
@Table(name = "feed_records")
public class FeedRecordEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "flock_id", length = 36, nullable = false, updatable = false)
	private String flockId;

	@Column(name = "feed_type_id", length = 36)
	private String feedTypeId;

	@Column(name = "record_date", nullable = false, updatable = false)
	private LocalDate recordDate;

	@Column(name = "amount", precision = 12, scale = 3, nullable = false)
	private BigDecimal amount;

	@Column(name = "unit", length = 20, nullable = false)
	private String unit = "KG";

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false)
	private CareSourceType sourceType = CareSourceType.MANUAL_ENTRY;

	@Column(name = "notes", columnDefinition = "text")
	private String notes;

	@Column(name = "recorded_by", length = 36)
	private String recordedBy;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected FeedRecordEntity() {
	}

	public FeedRecordEntity(String id, String flockId, String feedTypeId, LocalDate recordDate, BigDecimal amount,
			String unit, CareSourceType sourceType, String notes, String recordedBy) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.flockId = Objects.requireNonNull(flockId, "flockId must not be null");
		this.feedTypeId = feedTypeId;
		this.recordDate = Objects.requireNonNull(recordDate, "recordDate must not be null");
		this.amount = Objects.requireNonNull(amount, "amount must not be null");
		this.unit = (unit == null || unit.isBlank()) ? "KG" : unit.trim().toUpperCase();
		this.sourceType = sourceType == null ? CareSourceType.MANUAL_ENTRY : sourceType;
		this.notes = notes;
		this.recordedBy = recordedBy;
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

	public String getFeedTypeId() {
		return this.feedTypeId;
	}

	public LocalDate getRecordDate() {
		return this.recordDate;
	}

	public BigDecimal getAmount() {
		return this.amount;
	}

	public String getUnit() {
		return this.unit;
	}

	public CareSourceType getSourceType() {
		return this.sourceType;
	}

	public String getNotes() {
		return this.notes;
	}

	public String getRecordedBy() {
		return this.recordedBy;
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
		FeedRecordEntity that = (FeedRecordEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
