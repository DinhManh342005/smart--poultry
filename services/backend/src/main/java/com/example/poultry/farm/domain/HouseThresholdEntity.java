package com.example.poultry.farm.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "house_thresholds")
public class HouseThresholdEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "house_id", length = 36, nullable = false)
	private String houseId;

	@Enumerated(EnumType.STRING)
	@Column(name = "metric", length = 50, nullable = false)
	private ThresholdMetric metric;

	@Column(name = "min_normal", precision = 10, scale = 2)
	private BigDecimal minNormal;

	@Column(name = "max_normal", precision = 10, scale = 2)
	private BigDecimal maxNormal;

	@Column(name = "min_attention", precision = 10, scale = 2)
	private BigDecimal minAttention;

	@Column(name = "max_attention", precision = 10, scale = 2)
	private BigDecimal maxAttention;

	@Column(name = "min_critical", precision = 10, scale = 2)
	private BigDecimal minCritical;

	@Column(name = "max_critical", precision = 10, scale = 2)
	private BigDecimal maxCritical;

	@Column(name = "unit", length = 20, nullable = false)
	private String unit;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected HouseThresholdEntity() {
	}

	public HouseThresholdEntity(String id, String houseId, ThresholdMetric metric, BigDecimal minNormal,
			BigDecimal maxNormal, BigDecimal minAttention, BigDecimal maxAttention, BigDecimal minCritical,
			BigDecimal maxCritical, String unit) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.houseId = Objects.requireNonNull(houseId, "houseId must not be null");
		this.metric = Objects.requireNonNull(metric, "metric must not be null");
		this.unit = Objects.requireNonNull(unit, "unit must not be null");
		updateBounds(minNormal, maxNormal, minAttention, maxAttention, minCritical, maxCritical, unit);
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

	public void updateBounds(BigDecimal minNormal, BigDecimal maxNormal, BigDecimal minAttention,
			BigDecimal maxAttention, BigDecimal minCritical, BigDecimal maxCritical, String unit) {
		this.minNormal = minNormal;
		this.maxNormal = maxNormal;
		this.minAttention = minAttention;
		this.maxAttention = maxAttention;
		this.minCritical = minCritical;
		this.maxCritical = maxCritical;
		this.unit = Objects.requireNonNull(unit, "unit must not be null");
	}

	public String getId() {
		return this.id;
	}

	public String getHouseId() {
		return this.houseId;
	}

	public ThresholdMetric getMetric() {
		return this.metric;
	}

	public BigDecimal getMinNormal() {
		return this.minNormal;
	}

	public BigDecimal getMaxNormal() {
		return this.maxNormal;
	}

	public BigDecimal getMinAttention() {
		return this.minAttention;
	}

	public BigDecimal getMaxAttention() {
		return this.maxAttention;
	}

	public BigDecimal getMinCritical() {
		return this.minCritical;
	}

	public BigDecimal getMaxCritical() {
		return this.maxCritical;
	}

	public String getUnit() {
		return this.unit;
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
		HouseThresholdEntity that = (HouseThresholdEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
