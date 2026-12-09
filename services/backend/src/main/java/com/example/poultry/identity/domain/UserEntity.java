package com.example.poultry.identity.domain;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "users")
public class UserEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "username", length = 100, nullable = false, unique = true)
	private String username;

	@Column(name = "email", length = 255, nullable = false, unique = true)
	private String email;

	@Column(name = "password_hash", length = 255, nullable = false)
	private String passwordHash;

	@Column(name = "full_name", length = 255)
	private String fullName;

	@Column(name = "phone", length = 50)
	private String phone;

	@Column(name = "avatar_url", length = 500)
	private String avatarUrl;

	@Column(name = "is_active", nullable = false)
	private boolean active = true;

	@Column(name = "is_locked", nullable = false)
	private boolean locked = false;

	@Column(name = "failed_login_attempts", nullable = false)
	private int failedLoginAttempts = 0;

	@Column(name = "locked_at")
	private Instant lockedAt;

	@Column(name = "last_login_at")
	private Instant lastLoginAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@Version
	@Column(name = "version", nullable = false)
	private long version;

	protected UserEntity() {
	}

	public UserEntity(String id, String username, String email, String passwordHash, String fullName, String phone) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.username = Objects.requireNonNull(username, "username must not be null");
		this.email = Objects.requireNonNull(email, "email must not be null");
		this.passwordHash = Objects.requireNonNull(passwordHash, "passwordHash must not be null");
		this.fullName = fullName;
		this.phone = phone;
		this.active = true;
		this.locked = false;
		this.failedLoginAttempts = 0;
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

	public void recordSuccessfulLogin(Instant now) {
		this.failedLoginAttempts = 0;
		this.lastLoginAt = now;
	}

	public void recordFailedLogin(Instant now, int maxAttempts) {
		this.failedLoginAttempts += 1;
		if (this.failedLoginAttempts >= maxAttempts) {
			this.locked = true;
			this.lockedAt = now;
		}
	}

	public void updateProfile(String email, String fullName, String phone, String avatarUrl) {
		if (email != null) {
			this.email = email;
		}
		if (fullName != null) {
			this.fullName = fullName;
		}
		if (phone != null) {
			this.phone = phone;
		}
		if (avatarUrl != null) {
			this.avatarUrl = avatarUrl;
		}
	}

	public void updateStatus(Boolean isActive, Boolean isLocked, Instant now) {
		if (isActive != null) {
			this.active = isActive;
		}
		if (isLocked != null) {
			this.locked = isLocked;
			if (isLocked) {
				this.lockedAt = now;
			}
			else {
				this.lockedAt = null;
				this.failedLoginAttempts = 0;
			}
		}
	}

	public String getId() {
		return this.id;
	}

	public String getUsername() {
		return this.username;
	}

	public String getEmail() {
		return this.email;
	}

	public String getPasswordHash() {
		return this.passwordHash;
	}

	public String getFullName() {
		return this.fullName;
	}

	public String getPhone() {
		return this.phone;
	}

	public String getAvatarUrl() {
		return this.avatarUrl;
	}

	public boolean isActive() {
		return this.active;
	}

	public boolean isLocked() {
		return this.locked;
	}

	public int getFailedLoginAttempts() {
		return this.failedLoginAttempts;
	}

	public Instant getLockedAt() {
		return this.lockedAt;
	}

	public Instant getLastLoginAt() {
		return this.lastLoginAt;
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
		UserEntity that = (UserEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
