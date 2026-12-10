package com.example.poultry.iot.domain;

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
@Table(name = "device_commands")
public class DeviceCommandEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "device_id", length = 36, nullable = false, updatable = false)
	private String deviceId;

	@Enumerated(EnumType.STRING)
	@Column(name = "command_type", length = 50, nullable = false, updatable = false)
	private CommandType commandType;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "desired_state", columnDefinition = "json", nullable = false)
	private Map<String, Object> desiredState;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_mode", length = 20, nullable = false, updatable = false)
	private CommandSourceMode sourceMode;

	@Column(name = "idempotency_key", length = 100, nullable = false, unique = true, updatable = false)
	private String idempotencyKey;

	@Column(name = "actor_id", length = 36, updatable = false)
	private String actorId;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", length = 20, nullable = false)
	private CommandStatus status = CommandStatus.PENDING;

	@Column(name = "issued_at", nullable = false, updatable = false)
	private Instant issuedAt;

	@Column(name = "sent_at")
	private Instant sentAt;

	@Column(name = "acknowledged_at")
	private Instant acknowledgedAt;

	@Column(name = "failed_at")
	private Instant failedAt;

	@Column(name = "failure_reason")
	private String failureReason;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "actual_state", columnDefinition = "json")
	private Map<String, Object> actualState;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected DeviceCommandEntity() {
	}

	public DeviceCommandEntity(String id, String deviceId, CommandType commandType, Map<String, Object> desiredState,
			CommandSourceMode sourceMode, String idempotencyKey, String actorId, Instant issuedAt) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.deviceId = Objects.requireNonNull(deviceId, "deviceId must not be null");
		this.commandType = Objects.requireNonNull(commandType, "commandType must not be null");
		this.desiredState = desiredState == null ? Map.of() : desiredState;
		this.sourceMode = Objects.requireNonNull(sourceMode, "sourceMode must not be null");
		this.idempotencyKey = Objects.requireNonNull(idempotencyKey, "idempotencyKey must not be null");
		this.actorId = actorId;
		this.issuedAt = Objects.requireNonNull(issuedAt, "issuedAt must not be null");
		this.status = CommandStatus.PENDING;
	}

	@PrePersist
	void onCreate() {
		Instant now = Instant.now();
		if (this.issuedAt == null) {
			this.issuedAt = now;
		}
		if (this.createdAt == null) {
			this.createdAt = now;
		}
		this.updatedAt = now;
	}

	@PreUpdate
	void onUpdate() {
		this.updatedAt = Instant.now();
	}

	public void markSent(Instant now) {
		if (this.status == CommandStatus.PENDING) {
			this.status = CommandStatus.SENT;
			this.sentAt = now;
		}
	}

	public void markAcknowledged(Map<String, Object> actualState, Instant executedAt) {
		this.status = CommandStatus.ACKNOWLEDGED;
		this.acknowledgedAt = executedAt == null ? Instant.now() : executedAt;
		this.actualState = actualState;
		this.failureReason = null;
	}

	public void markFailed(String reason, Map<String, Object> actualState, Instant failedAt) {
		this.status = CommandStatus.FAILED;
		this.failedAt = failedAt == null ? Instant.now() : failedAt;
		this.failureReason = reason;
		this.actualState = actualState;
	}

	public void markTimedOut(Instant now) {
		this.status = CommandStatus.TIMEOUT;
		this.failedAt = now;
		this.failureReason = "Command timed out waiting for device acknowledgement";
	}

	public boolean isTerminal() {
		return this.status == CommandStatus.ACKNOWLEDGED || this.status == CommandStatus.FAILED
				|| this.status == CommandStatus.TIMEOUT;
	}

	public String getId() {
		return this.id;
	}

	public String getDeviceId() {
		return this.deviceId;
	}

	public CommandType getCommandType() {
		return this.commandType;
	}

	public Map<String, Object> getDesiredState() {
		return this.desiredState;
	}

	public CommandSourceMode getSourceMode() {
		return this.sourceMode;
	}

	public String getIdempotencyKey() {
		return this.idempotencyKey;
	}

	public String getActorId() {
		return this.actorId;
	}

	public CommandStatus getStatus() {
		return this.status;
	}

	public Instant getIssuedAt() {
		return this.issuedAt;
	}

	public Instant getSentAt() {
		return this.sentAt;
	}

	public Instant getAcknowledgedAt() {
		return this.acknowledgedAt;
	}

	public Instant getFailedAt() {
		return this.failedAt;
	}

	public String getFailureReason() {
		return this.failureReason;
	}

	public Map<String, Object> getActualState() {
		return this.actualState;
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
		DeviceCommandEntity that = (DeviceCommandEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
