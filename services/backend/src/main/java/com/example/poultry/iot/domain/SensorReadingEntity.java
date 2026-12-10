package com.example.poultry.iot.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "sensor_readings")
public class SensorReadingEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "device_id", length = 36, nullable = false, updatable = false)
	private String deviceId;

	@Column(name = "house_id", length = 36, nullable = false, updatable = false)
	private String houseId;

	@Column(name = "zone_id", length = 50, updatable = false)
	private String zoneId;

	@Column(name = "message_id", length = 100, nullable = false, updatable = false)
	private String messageId;

	@Column(name = "measured_at", nullable = false, updatable = false)
	private Instant measuredAt;

	@Column(name = "received_at", nullable = false, updatable = false)
	private Instant receivedAt;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false, updatable = false)
	private TelemetrySourceType sourceType;

	@Enumerated(EnumType.STRING)
	@Column(name = "metric", length = 50, nullable = false, updatable = false)
	private SensorMetric metric;

	@Column(name = "`value`", precision = 12, scale = 4, nullable = false, updatable = false)
	private BigDecimal value;

	@Column(name = "unit", length = 20, nullable = false, updatable = false)
	private String unit;

	@Enumerated(EnumType.STRING)
	@Column(name = "quality_status", length = 20, nullable = false, updatable = false)
	private ReadingQuality qualityStatus;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected SensorReadingEntity() {
	}

	public SensorReadingEntity(String id, String deviceId, String houseId, String zoneId, String messageId,
			Instant measuredAt, Instant receivedAt, TelemetrySourceType sourceType, SensorMetric metric,
			BigDecimal value, String unit, ReadingQuality qualityStatus) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.deviceId = Objects.requireNonNull(deviceId, "deviceId must not be null");
		this.houseId = Objects.requireNonNull(houseId, "houseId must not be null");
		this.zoneId = zoneId;
		this.messageId = Objects.requireNonNull(messageId, "messageId must not be null");
		this.measuredAt = Objects.requireNonNull(measuredAt, "measuredAt must not be null");
		this.receivedAt = Objects.requireNonNull(receivedAt, "receivedAt must not be null");
		this.sourceType = Objects.requireNonNull(sourceType, "sourceType must not be null");
		this.metric = Objects.requireNonNull(metric, "metric must not be null");
		this.value = Objects.requireNonNull(value, "value must not be null");
		this.unit = Objects.requireNonNull(unit, "unit must not be null");
		this.qualityStatus = Objects.requireNonNull(qualityStatus, "qualityStatus must not be null");
	}

	@PrePersist
	void onCreate() {
		if (this.createdAt == null) {
			this.createdAt = this.receivedAt == null ? Instant.now() : this.receivedAt;
		}
	}

	public String getId() {
		return this.id;
	}

	public String getDeviceId() {
		return this.deviceId;
	}

	public String getHouseId() {
		return this.houseId;
	}

	public String getZoneId() {
		return this.zoneId;
	}

	public String getMessageId() {
		return this.messageId;
	}

	public Instant getMeasuredAt() {
		return this.measuredAt;
	}

	public Instant getReceivedAt() {
		return this.receivedAt;
	}

	public TelemetrySourceType getSourceType() {
		return this.sourceType;
	}

	public SensorMetric getMetric() {
		return this.metric;
	}

	public BigDecimal getValue() {
		return this.value;
	}

	public String getUnit() {
		return this.unit;
	}

	public ReadingQuality getQualityStatus() {
		return this.qualityStatus;
	}

	public Instant getCreatedAt() {
		return this.createdAt;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		SensorReadingEntity that = (SensorReadingEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
