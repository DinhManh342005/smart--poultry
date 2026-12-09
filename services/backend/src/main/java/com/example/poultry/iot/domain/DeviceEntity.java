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
import jakarta.persistence.Version;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "devices")
public class DeviceEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "device_code", length = 100, nullable = false, unique = true)
	private String deviceCode;

	@Enumerated(EnumType.STRING)
	@Column(name = "device_type", length = 50, nullable = false)
	private DeviceType deviceType;

	@Enumerated(EnumType.STRING)
	@Column(name = "protocol", length = 50)
	private DeviceProtocol protocol;

	@Column(name = "firmware_version", length = 50)
	private String firmwareVersion;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "configuration", columnDefinition = "json")
	private Map<String, Object> configuration;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", length = 20, nullable = false)
	private DeviceStatus status = DeviceStatus.OFFLINE;

	@Column(name = "last_seen_at")
	private Instant lastSeenAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@Version
	@Column(name = "version", nullable = false)
	private long version;

	protected DeviceEntity() {
	}

	public DeviceEntity(String id, String deviceCode, DeviceType deviceType, DeviceProtocol protocol,
			String firmwareVersion, Map<String, Object> configuration) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.deviceCode = Objects.requireNonNull(deviceCode, "deviceCode must not be null");
		this.deviceType = Objects.requireNonNull(deviceType, "deviceType must not be null");
		this.protocol = protocol == null ? DeviceProtocol.HTTP : protocol;
		this.firmwareVersion = firmwareVersion;
		this.configuration = configuration;
		this.status = DeviceStatus.OFFLINE;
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

	public void updateDetails(DeviceProtocol protocol, String firmwareVersion, DeviceStatus status,
			Map<String, Object> configuration) {
		if (protocol != null) {
			this.protocol = protocol;
		}
		if (firmwareVersion != null) {
			this.firmwareVersion = firmwareVersion;
		}
		if (status != null) {
			this.status = status;
		}
		if (configuration != null) {
			this.configuration = configuration;
		}
	}

	public void markSeen(Instant seenAt) {
		this.lastSeenAt = seenAt;
		this.status = DeviceStatus.ONLINE;
	}

	public String getId() {
		return this.id;
	}

	public String getDeviceCode() {
		return this.deviceCode;
	}

	public DeviceType getDeviceType() {
		return this.deviceType;
	}

	public DeviceProtocol getProtocol() {
		return this.protocol;
	}

	public String getFirmwareVersion() {
		return this.firmwareVersion;
	}

	public Map<String, Object> getConfiguration() {
		return this.configuration;
	}

	public DeviceStatus getStatus() {
		return this.status;
	}

	public Instant getLastSeenAt() {
		return this.lastSeenAt;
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
		DeviceEntity that = (DeviceEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
