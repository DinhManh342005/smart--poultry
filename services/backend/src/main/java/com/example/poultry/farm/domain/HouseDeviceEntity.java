package com.example.poultry.farm.domain;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "house_devices")
public class HouseDeviceEntity {

	@EmbeddedId
	private HouseDeviceId id;

	@Column(name = "zone_id", length = 50)
	private String zoneId;

	@Column(name = "installed_at", nullable = false, updatable = false)
	private Instant installedAt;

	protected HouseDeviceEntity() {
	}

	public HouseDeviceEntity(String houseId, String deviceId, String zoneId) {
		this.id = new HouseDeviceId(houseId, deviceId);
		this.zoneId = zoneId;
	}

	@PrePersist
	void onCreate() {
		if (this.installedAt == null) {
			this.installedAt = Instant.now();
		}
	}

	public HouseDeviceId getId() {
		return this.id;
	}

	public String getZoneId() {
		return this.zoneId;
	}

	public Instant getInstalledAt() {
		return this.installedAt;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		HouseDeviceEntity that = (HouseDeviceEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
