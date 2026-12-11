package com.example.poultry.alert.domain;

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
@Table(name = "alerts")
public class AlertEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Enumerated(EnumType.STRING)
	@Column(name = "alert_type", length = 50, nullable = false, updatable = false)
	private AlertType alertType;

	@Enumerated(EnumType.STRING)
	@Column(name = "severity", length = 20, nullable = false)
	private AlertSeverity severity;

	@Column(name = "house_id", length = 36, updatable = false)
	private String houseId;

	@Column(name = "flock_id", length = 36, updatable = false)
	private String flockId;

	@Column(name = "device_id", length = 36, updatable = false)
	private String deviceId;

	@Column(name = "title", length = 255, nullable = false)
	private String title;

	@Column(name = "description", columnDefinition = "text")
	private String description;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "evidence", columnDefinition = "json", nullable = false)
	private Map<String, Object> evidence;

	@Column(name = "deduplication_key", length = 200, updatable = false)
	private String deduplicationKey;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", length = 20, nullable = false)
	private AlertStatus status = AlertStatus.OPEN;

	@Column(name = "acknowledged_by", length = 36)
	private String acknowledgedBy;

	@Column(name = "acknowledged_at")
	private Instant acknowledgedAt;

	@Column(name = "resolved_by", length = 36)
	private String resolvedBy;

	@Column(name = "resolved_at")
	private Instant resolvedAt;

	@Column(name = "dismissed_by", length = 36)
	private String dismissedBy;

	@Column(name = "dismissed_at")
	private Instant dismissedAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected AlertEntity() {
	}

	public AlertEntity(String id, AlertType alertType, AlertSeverity severity, String houseId, String flockId,
			String deviceId, String title, String description, Map<String, Object> evidence, String deduplicationKey) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.alertType = Objects.requireNonNull(alertType, "alertType must not be null");
		this.severity = Objects.requireNonNull(severity, "severity must not be null");
		this.houseId = houseId;
		this.flockId = flockId;
		this.deviceId = deviceId;
		this.title = Objects.requireNonNull(title, "title must not be null");
		this.description = description;
		this.evidence = Objects.requireNonNull(evidence, "evidence must not be null");
		this.deduplicationKey = deduplicationKey;
		this.status = AlertStatus.OPEN;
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

	public void escalateIfHigher(AlertSeverity newSeverity, String newTitle, String newDescription,
			Map<String, Object> newEvidence) {
		if (newSeverity.isHigherThan(this.severity)) {
			this.severity = newSeverity;
			if (newTitle != null && !newTitle.isBlank()) {
				this.title = newTitle;
			}
		}
		if (newDescription != null && !newDescription.isBlank()) {
			this.description = newDescription;
		}
		if (newEvidence != null && !newEvidence.isEmpty()) {
			this.evidence = newEvidence;
		}
	}

	public void acknowledge(String actorId, Instant now) {
		this.status = AlertStatus.ACKNOWLEDGED;
		this.acknowledgedBy = actorId;
		this.acknowledgedAt = now;
	}

	public void transitionTo(AlertStatus targetStatus, String actorId, Instant now) {
		this.status = targetStatus;
		if (targetStatus == AlertStatus.RESOLVED) {
			this.resolvedBy = actorId;
			this.resolvedAt = now;
		}
		else if (targetStatus == AlertStatus.DISMISSED) {
			this.dismissedBy = actorId;
			this.dismissedAt = now;
		}
	}

	public String getId() {
		return this.id;
	}

	public AlertType getAlertType() {
		return this.alertType;
	}

	public AlertSeverity getSeverity() {
		return this.severity;
	}

	public String getHouseId() {
		return this.houseId;
	}

	public String getFlockId() {
		return this.flockId;
	}

	public String getDeviceId() {
		return this.deviceId;
	}

	public String getTitle() {
		return this.title;
	}

	public String getDescription() {
		return this.description;
	}

	public Map<String, Object> getEvidence() {
		return this.evidence;
	}

	public String getDeduplicationKey() {
		return this.deduplicationKey;
	}

	public AlertStatus getStatus() {
		return this.status;
	}

	public String getAcknowledgedBy() {
		return this.acknowledgedBy;
	}

	public Instant getAcknowledgedAt() {
		return this.acknowledgedAt;
	}

	public String getResolvedBy() {
		return this.resolvedBy;
	}

	public Instant getResolvedAt() {
		return this.resolvedAt;
	}

	public String getDismissedBy() {
		return this.dismissedBy;
	}

	public Instant getDismissedAt() {
		return this.dismissedAt;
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
		AlertEntity that = (AlertEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
