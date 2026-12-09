package com.example.poultry.farm.domain;

import java.io.Serializable;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class HouseDeviceId implements Serializable {

	@Column(name = "house_id", length = 36, nullable = false)
	private String houseId;

	@Column(name = "device_id", length = 36, nullable = false)
	private String deviceId;

	protected HouseDeviceId() {
	}

	public HouseDeviceId(String houseId, String deviceId) {
		this.houseId = Objects.requireNonNull(houseId, "houseId must not be null");
		this.deviceId = Objects.requireNonNull(deviceId, "deviceId must not be null");
	}

	public String getHouseId() {
		return this.houseId;
	}

	public String getDeviceId() {
		return this.deviceId;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		HouseDeviceId that = (HouseDeviceId) o;
		return Objects.equals(this.houseId, that.houseId) && Objects.equals(this.deviceId, that.deviceId);
	}

	@Override
	public int hashCode() {
		return Objects.hash(this.houseId, this.deviceId);
	}

}
