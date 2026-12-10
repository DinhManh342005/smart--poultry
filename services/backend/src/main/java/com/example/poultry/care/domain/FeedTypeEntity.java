package com.example.poultry.care.domain;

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
@Table(name = "feed_types")
public class FeedTypeEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "code", length = 50, nullable = false, unique = true, updatable = false)
	private String code;

	@Column(name = "name", length = 255, nullable = false)
	private String name;

	@Column(name = "description", columnDefinition = "text")
	private String description;

	@Column(name = "unit", length = 20, nullable = false)
	private String unit = "KG";

	@Column(name = "protein_percent", precision = 5, scale = 2)
	private BigDecimal proteinPercent;

	@Column(name = "energy_kcal_kg", precision = 10, scale = 2)
	private BigDecimal energyKcalKg;

	@Enumerated(EnumType.STRING)
	@Column(name = "stage", length = 50)
	private FeedStage stage;

	@Column(name = "is_active", nullable = false)
	private boolean active = true;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected FeedTypeEntity() {
	}

	public FeedTypeEntity(String id, String code, String name, String description, String unit,
			BigDecimal proteinPercent, BigDecimal energyKcalKg, FeedStage stage, Boolean active) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.code = Objects.requireNonNull(code, "code must not be null");
		this.name = Objects.requireNonNull(name, "name must not be null");
		this.description = description;
		this.unit = (unit == null || unit.isBlank()) ? "KG" : unit.trim().toUpperCase();
		this.proteinPercent = proteinPercent;
		this.energyKcalKg = energyKcalKg;
		this.stage = stage;
		this.active = active == null || active;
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

	public String getId() {
		return this.id;
	}

	public String getCode() {
		return this.code;
	}

	public String getName() {
		return this.name;
	}

	public String getDescription() {
		return this.description;
	}

	public String getUnit() {
		return this.unit;
	}

	public BigDecimal getProteinPercent() {
		return this.proteinPercent;
	}

	public BigDecimal getEnergyKcalKg() {
		return this.energyKcalKg;
	}

	public FeedStage getStage() {
		return this.stage;
	}

	public boolean isActive() {
		return this.active;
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
		FeedTypeEntity that = (FeedTypeEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
