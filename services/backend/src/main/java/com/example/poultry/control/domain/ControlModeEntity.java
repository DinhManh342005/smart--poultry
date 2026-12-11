package com.example.poultry.control.domain;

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
@Table(name = "control_modes")
public class ControlModeEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "house_id", length = 36, nullable = false, unique = true, updatable = false)
	private String houseId;

	@Enumerated(EnumType.STRING)
	@Column(name = "mode", length = 20, nullable = false)
	private ControlModeType mode = ControlModeType.MANUAL;

	@Column(name = "policy_id", length = 36)
	private String policyId;

	@Column(name = "enabled", nullable = false)
	private boolean enabled = true;

	@Column(name = "changed_by", length = 36)
	private String changedBy;

	@Column(name = "changed_at", nullable = false)
	private Instant changedAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected ControlModeEntity() {
	}

	public ControlModeEntity(String id, String houseId, ControlModeType mode, String policyId, boolean enabled,
			String changedBy) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.houseId = Objects.requireNonNull(houseId, "houseId must not be null");
		this.mode = Objects.requireNonNull(mode, "mode must not be null");
		this.policyId = policyId;
		this.enabled = enabled;
		this.changedBy = changedBy;
		this.changedAt = Instant.now();
	}

	@PrePersist
	void onCreate() {
		Instant now = Instant.now();
		if (this.changedAt == null) {
			this.changedAt = now;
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

	public void updateMode(ControlModeType newMode, String newPolicyId, Boolean newEnabled, String actorId) {
		this.mode = Objects.requireNonNull(newMode, "newMode must not be null");
		this.policyId = newPolicyId;
		if (newEnabled != null) {
			this.enabled = newEnabled;
		}
		this.changedBy = actorId;
		this.changedAt = Instant.now();
	}

	public String getId() {
		return this.id;
	}

	public String getHouseId() {
		return this.houseId;
	}

	public ControlModeType getMode() {
		return this.mode;
	}

	public String getPolicyId() {
		return this.policyId;
	}

	public boolean isEnabled() {
		return this.enabled;
	}

	public String getChangedBy() {
		return this.changedBy;
	}

	public Instant getChangedAt() {
		return this.changedAt;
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
		ControlModeEntity that = (ControlModeEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
