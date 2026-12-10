package com.example.poultry.care.domain;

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
@Table(name = "vaccinations")
public class VaccinationEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "flock_id", length = 36, nullable = false, updatable = false)
	private String flockId;

	@Column(name = "vaccine_name", length = 255, nullable = false)
	private String vaccineName;

	@Enumerated(EnumType.STRING)
	@Column(name = "vaccine_type", length = 50)
	private VaccineType vaccineType;

	@Column(name = "manufacturer", length = 255)
	private String manufacturer;

	@Column(name = "batch_number", length = 100)
	private String batchNumber;

	@Column(name = "administered_at", nullable = false)
	private Instant administeredAt;

	@Column(name = "dosage", length = 100)
	private String dosage;

	@Enumerated(EnumType.STRING)
	@Column(name = "route", length = 50)
	private VaccinationRoute route;

	@Column(name = "administered_by", length = 36)
	private String administeredBy;

	@Column(name = "notes", columnDefinition = "text")
	private String notes;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false)
	private CareSourceType sourceType = CareSourceType.MANUAL_ENTRY;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected VaccinationEntity() {
	}

	public VaccinationEntity(String id, String flockId, String vaccineName, VaccineType vaccineType,
			String manufacturer, String batchNumber, Instant administeredAt, String dosage, VaccinationRoute route,
			String administeredBy, String notes, CareSourceType sourceType) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.flockId = Objects.requireNonNull(flockId, "flockId must not be null");
		this.vaccineName = Objects.requireNonNull(vaccineName, "vaccineName must not be null");
		this.vaccineType = vaccineType;
		this.manufacturer = manufacturer;
		this.batchNumber = batchNumber;
		this.administeredAt = Objects.requireNonNull(administeredAt, "administeredAt must not be null");
		this.dosage = dosage;
		this.route = route;
		this.administeredBy = administeredBy;
		this.notes = notes;
		this.sourceType = sourceType == null ? CareSourceType.MANUAL_ENTRY : sourceType;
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

	public String getFlockId() {
		return this.flockId;
	}

	public String getVaccineName() {
		return this.vaccineName;
	}

	public VaccineType getVaccineType() {
		return this.vaccineType;
	}

	public String getManufacturer() {
		return this.manufacturer;
	}

	public String getBatchNumber() {
		return this.batchNumber;
	}

	public Instant getAdministeredAt() {
		return this.administeredAt;
	}

	public String getDosage() {
		return this.dosage;
	}

	public VaccinationRoute getRoute() {
		return this.route;
	}

	public String getAdministeredBy() {
		return this.administeredBy;
	}

	public String getNotes() {
		return this.notes;
	}

	public CareSourceType getSourceType() {
		return this.sourceType;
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
		VaccinationEntity that = (VaccinationEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
