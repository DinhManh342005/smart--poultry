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
import jakarta.persistence.Version;

@Entity
@Table(name = "houses")
public class HouseEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "farm_id", length = 36, nullable = false)
	private String farmId;

	@Column(name = "code", length = 50, nullable = false)
	private String code;

	@Column(name = "name", length = 255, nullable = false)
	private String name;

	@Column(name = "capacity", nullable = false)
	private int capacity;

	@Column(name = "area_sqm", precision = 10, scale = 2)
	private BigDecimal areaSqm;

	@Column(name = "length_m", precision = 8, scale = 2)
	private BigDecimal lengthM;

	@Column(name = "width_m", precision = 8, scale = 2)
	private BigDecimal widthM;

	@Column(name = "height_m", precision = 8, scale = 2)
	private BigDecimal heightM;

	@Enumerated(EnumType.STRING)
	@Column(name = "orientation", length = 20)
	private HouseOrientation orientation;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", length = 20, nullable = false)
	private HouseStatus status = HouseStatus.ACTIVE;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@Version
	@Column(name = "version", nullable = false)
	private long version;

	protected HouseEntity() {
	}

	public HouseEntity(String id, String farmId, String code, String name, int capacity, BigDecimal areaSqm,
			BigDecimal lengthM, BigDecimal widthM, BigDecimal heightM, HouseOrientation orientation,
			HouseStatus status) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.farmId = Objects.requireNonNull(farmId, "farmId must not be null");
		this.code = Objects.requireNonNull(code, "code must not be null");
		this.name = Objects.requireNonNull(name, "name must not be null");
		this.capacity = capacity;
		this.areaSqm = areaSqm;
		this.lengthM = lengthM;
		this.widthM = widthM;
		this.heightM = heightM;
		this.orientation = orientation;
		this.status = status == null ? HouseStatus.ACTIVE : status;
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

	public void updateDetails(String name, Integer capacity, BigDecimal areaSqm, BigDecimal lengthM, BigDecimal widthM,
			BigDecimal heightM, HouseOrientation orientation, HouseStatus status) {
		if (name != null) {
			this.name = name;
		}
		if (capacity != null) {
			this.capacity = capacity;
		}
		if (areaSqm != null) {
			this.areaSqm = areaSqm;
		}
		if (lengthM != null) {
			this.lengthM = lengthM;
		}
		if (widthM != null) {
			this.widthM = widthM;
		}
		if (heightM != null) {
			this.heightM = heightM;
		}
		if (orientation != null) {
			this.orientation = orientation;
		}
		if (status != null) {
			this.status = status;
		}
	}

	public String getId() {
		return this.id;
	}

	public String getFarmId() {
		return this.farmId;
	}

	public String getCode() {
		return this.code;
	}

	public String getName() {
		return this.name;
	}

	public int getCapacity() {
		return this.capacity;
	}

	public BigDecimal getAreaSqm() {
		return this.areaSqm;
	}

	public BigDecimal getLengthM() {
		return this.lengthM;
	}

	public BigDecimal getWidthM() {
		return this.widthM;
	}

	public BigDecimal getHeightM() {
		return this.heightM;
	}

	public HouseOrientation getOrientation() {
		return this.orientation;
	}

	public HouseStatus getStatus() {
		return this.status;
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
		HouseEntity that = (HouseEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
