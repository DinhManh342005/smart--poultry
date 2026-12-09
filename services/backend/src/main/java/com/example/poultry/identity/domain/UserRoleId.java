package com.example.poultry.identity.domain;

import java.io.Serializable;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class UserRoleId implements Serializable {

	@Column(name = "user_id", length = 36, nullable = false)
	private String userId;

	@Column(name = "role_id", length = 36, nullable = false)
	private String roleId;

	protected UserRoleId() {
	}

	public UserRoleId(String userId, String roleId) {
		this.userId = Objects.requireNonNull(userId, "userId must not be null");
		this.roleId = Objects.requireNonNull(roleId, "roleId must not be null");
	}

	public String getUserId() {
		return this.userId;
	}

	public String getRoleId() {
		return this.roleId;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		UserRoleId that = (UserRoleId) o;
		return Objects.equals(this.userId, that.userId) && Objects.equals(this.roleId, that.roleId);
	}

	@Override
	public int hashCode() {
		return Objects.hash(this.userId, this.roleId);
	}

}
