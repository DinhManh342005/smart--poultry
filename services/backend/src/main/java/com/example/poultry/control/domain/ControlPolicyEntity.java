package com.example.poultry.control.domain;

import java.time.Instant;
import java.util.Map;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "control_policies")
public class ControlPolicyEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "house_id", length = 36, nullable = false, updatable = false)
	private String houseId;

	@Column(name = "name", length = 255, nullable = false)
	private String name;

	@Column(name = "version", nullable = false)
	private int version = 1;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "config", columnDefinition = "json", nullable = false)
	private Map<String, Object> config;

	@Column(name = "is_active", nullable = false)
	private boolean active = false;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "safety_bounds", columnDefinition = "json", nullable = false)
	private Map<String, Object> safetyBounds;

	@Column(name = "created_by", length = 36, updatable = false)
	private String createdBy;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected ControlPolicyEntity() {
	}

	public ControlPolicyEntity(String id, String houseId, String name, int version, Map<String, Object> config,
			boolean active, Map<String, Object> safetyBounds, String createdBy) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.houseId = Objects.requireNonNull(houseId, "houseId must not be null");
		this.name = Objects.requireNonNull(name, "name must not be null");
		this.version = Math.max(1, version);
		this.config = config == null ? Map.of() : config;
		this.active = active;
		this.safetyBounds = safetyBounds == null ? Map.of() : safetyBounds;
		this.createdBy = createdBy;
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

	public void updatePolicy(String newName, Map<String, Object> newConfig, Boolean newActive,
			Map<String, Object> newSafetyBounds) {
		if (newName != null && !newName.isBlank()) {
			this.name = newName.trim();
		}
		if (newConfig != null) {
			this.config = newConfig;
		}
		if (newSafetyBounds != null) {
			this.safetyBounds = newSafetyBounds;
		}
		if (newActive != null) {
			this.active = newActive;
		}
		this.version += 1;
	}

	public void deactivate() {
		this.active = false;
	}

	public String getId() {
		return this.id;
	}

	public String getHouseId() {
		return this.houseId;
	}

	public String getName() {
		return this.name;
	}

	public int getVersion() {
		return this.version;
	}

	public Map<String, Object> getConfig() {
		return this.config;
	}

	public boolean isActive() {
		return this.active;
	}

	public Map<String, Object> getSafetyBounds() {
		return this.safetyBounds;
	}

	public String getCreatedBy() {
		return this.createdBy;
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
		ControlPolicyEntity that = (ControlPolicyEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
