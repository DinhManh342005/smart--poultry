package com.example.poultry.control.domain;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "control_decisions")
public class ControlDecisionEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "house_id", length = 36, nullable = false, updatable = false)
	private String houseId;

	@Column(name = "policy_id", length = 36, updatable = false)
	private String policyId;

	@Enumerated(EnumType.STRING)
	@Column(name = "mode", length = 20, nullable = false, updatable = false)
	private ControlModeType mode;

	@Enumerated(EnumType.STRING)
	@Column(name = "trigger_type", length = 50, updatable = false)
	private ControlTriggerType triggerType;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "input_data", columnDefinition = "json", nullable = false, updatable = false)
	private Map<String, Object> inputData;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "decision", columnDefinition = "json", nullable = false)
	private Map<String, Object> decision;

	@Column(name = "executed", nullable = false)
	private boolean executed = false;

	@Column(name = "command_id", length = 36)
	private String commandId;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected ControlDecisionEntity() {
	}

	public ControlDecisionEntity(String id, String houseId, String policyId, ControlModeType mode,
			ControlTriggerType triggerType, Map<String, Object> inputData, Map<String, Object> decision) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.houseId = Objects.requireNonNull(houseId, "houseId must not be null");
		this.policyId = policyId;
		this.mode = Objects.requireNonNull(mode, "mode must not be null");
		this.triggerType = triggerType;
		this.inputData = Objects.requireNonNull(inputData, "inputData must not be null");
		this.decision = Objects.requireNonNull(decision, "decision must not be null");
		this.executed = false;
	}

	@PrePersist
	void onCreate() {
		if (this.createdAt == null) {
			this.createdAt = Instant.now();
		}
	}

	public void markAccepted(String actorId, Instant now, String dispatchedCommandId, boolean wasExecuted,
			String note) {
		Map<String, Object> updated = new LinkedHashMap<>(this.decision);
		updated.put("status", "ACCEPTED");
		updated.put("acceptedBy", actorId);
		updated.put("acceptedAt", now.toString());
		if (note != null && !note.isBlank()) {
			updated.put("note", note.trim());
		}
		this.decision = updated;
		this.executed = wasExecuted;
		this.commandId = dispatchedCommandId;
	}

	public void markRejected(String actorId, Instant now, String reason) {
		Map<String, Object> updated = new LinkedHashMap<>(this.decision);
		updated.put("status", "REJECTED");
		updated.put("rejectedBy", actorId);
		updated.put("rejectedAt", now.toString());
		if (reason != null && !reason.isBlank()) {
			updated.put("rejectionReason", reason.trim());
		}
		this.decision = updated;
		this.executed = false;
		this.commandId = null;
	}

	public void markExpired(Instant now) {
		Map<String, Object> updated = new LinkedHashMap<>(this.decision);
		updated.put("status", "EXPIRED");
		updated.put("expiredAt", now.toString());
		this.decision = updated;
		this.executed = false;
	}

	public void markAutomaticExecuted(String dispatchedCommandId, Instant executedAt) {
		Map<String, Object> updated = new LinkedHashMap<>(this.decision);
		updated.put("status", "EXECUTED");
		updated.put("executedAt", executedAt.toString());
		this.decision = updated;
		this.executed = true;
		this.commandId = dispatchedCommandId;
	}

	public String getId() {
		return this.id;
	}

	public String getHouseId() {
		return this.houseId;
	}

	public String getPolicyId() {
		return this.policyId;
	}

	public ControlModeType getMode() {
		return this.mode;
	}

	public ControlTriggerType getTriggerType() {
		return this.triggerType;
	}

	public Map<String, Object> getInputData() {
		return this.inputData;
	}

	public Map<String, Object> getDecision() {
		return this.decision;
	}

	public boolean isExecuted() {
		return this.executed;
	}

	public String getCommandId() {
		return this.commandId;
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
		ControlDecisionEntity that = (ControlDecisionEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
