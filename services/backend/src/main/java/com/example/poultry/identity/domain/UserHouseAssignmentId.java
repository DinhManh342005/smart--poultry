package com.example.poultry.identity.domain;

import java.io.Serializable;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class UserHouseAssignmentId implements Serializable {

	@Column(name = "user_id", length = 36, nullable = false)
	private String userId;

	@Column(name = "house_id", length = 36, nullable = false)
	private String houseId;

	protected UserHouseAssignmentId() {
	}

	public UserHouseAssignmentId(String userId, String houseId) {
		this.userId = Objects.requireNonNull(userId, "userId must not be null");
		this.houseId = Objects.requireNonNull(houseId, "houseId must not be null");
	}

	public String getUserId() {
		return this.userId;
	}

	public String getHouseId() {
		return this.houseId;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		UserHouseAssignmentId that = (UserHouseAssignmentId) o;
		return Objects.equals(this.userId, that.userId) && Objects.equals(this.houseId, that.houseId);
	}

	@Override
	public int hashCode() {
		return Objects.hash(this.userId, this.houseId);
	}

}
