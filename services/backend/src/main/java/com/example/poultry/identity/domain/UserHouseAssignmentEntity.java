package com.example.poultry.identity.domain;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "user_house_assignments")
public class UserHouseAssignmentEntity {

	@EmbeddedId
	private UserHouseAssignmentId id;

	@Column(name = "assigned_at", nullable = false, updatable = false)
	private Instant assignedAt;

	@Column(name = "assigned_by", length = 36)
	private String assignedBy;

	protected UserHouseAssignmentEntity() {
	}

	public UserHouseAssignmentEntity(String userId, String houseId, String assignedBy) {
		this.id = new UserHouseAssignmentId(userId, houseId);
		this.assignedBy = assignedBy;
	}

	@PrePersist
	void onCreate() {
		if (this.assignedAt == null) {
			this.assignedAt = Instant.now();
		}
	}

	public UserHouseAssignmentId getId() {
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
		UserHouseAssignmentEntity that = (UserHouseAssignmentEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
