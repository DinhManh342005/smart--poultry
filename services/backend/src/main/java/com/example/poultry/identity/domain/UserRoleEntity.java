package com.example.poultry.identity.domain;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "user_roles")
public class UserRoleEntity {

	@EmbeddedId
	private UserRoleId id;

	@Column(name = "assigned_at", nullable = false, updatable = false)
	private Instant assignedAt;

	@Column(name = "assigned_by", length = 36)
	private String assignedBy;

	protected UserRoleEntity() {
	}

	public UserRoleEntity(String userId, String roleId, String assignedBy) {
		this.id = new UserRoleId(userId, roleId);
		this.assignedBy = assignedBy;
	}

	@PrePersist
	void onCreate() {
		if (this.assignedAt == null) {
			this.assignedAt = Instant.now();
		}
	}

	public UserRoleId getId() {
		return this.id;
	}

	public Instant getAssignedAt() {
		return this.assignedAt;
	}

	public String getAssignedBy() {
		return this.assignedBy;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		UserRoleEntity that = (UserRoleEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
