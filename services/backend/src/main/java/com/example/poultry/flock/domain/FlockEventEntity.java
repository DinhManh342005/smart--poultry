package com.example.poultry.flock.domain;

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
@Table(name = "flock_events")
public class FlockEventEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "flock_id", length = 36, nullable = false, updatable = false)
	private String flockId;

	@Enumerated(EnumType.STRING)
	@Column(name = "event_type", length = 50, nullable = false, updatable = false)
	private FlockEventType eventType;

	@Column(name = "quantity", nullable = false, updatable = false)
	private int quantity;

	@Column(name = "occurred_at", nullable = false, updatable = false)
	private Instant occurredAt;

	@Column(name = "reason", columnDefinition = "text")
	private String reason;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false, updatable = false)
	private FlockSourceType sourceType = FlockSourceType.MANUAL_ENTRY;

	@Column(name = "performed_by", length = 36, updatable = false)
	private String performedBy;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected FlockEventEntity() {
	}

	public FlockEventEntity(String id, String flockId, FlockEventType eventType, int quantity, Instant occurredAt,
			String reason, FlockSourceType sourceType, String performedBy) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.flockId = Objects.requireNonNull(flockId, "flockId must not be null");
		this.eventType = Objects.requireNonNull(eventType, "eventType must not be null");
		this.quantity = quantity;
		this.occurredAt = Objects.requireNonNull(occurredAt, "occurredAt must not be null");
		this.reason = reason;
		this.sourceType = sourceType == null ? FlockSourceType.MANUAL_ENTRY : sourceType;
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

	public String getFlockId() {
		return this.flockId;
	}

	public FlockEventType getEventType() {
		return this.eventType;
	}

	public int getQuantity() {
		return this.quantity;
	}

	public Instant getOccurredAt() {
		return this.occurredAt;
	}

	public String getReason() {
		return this.reason;
	}

	public FlockSourceType getSourceType() {
		return this.sourceType;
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
		FlockEventEntity that = (FlockEventEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
