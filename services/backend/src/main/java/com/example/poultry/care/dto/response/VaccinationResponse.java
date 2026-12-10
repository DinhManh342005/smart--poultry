package com.example.poultry.care.dto.response;

import java.time.Instant;

import com.example.poultry.care.domain.CareSourceType;
import com.example.poultry.care.domain.VaccinationEntity;
import com.example.poultry.care.domain.VaccinationRoute;
import com.example.poultry.care.domain.VaccineType;

public record VaccinationResponse(String id, String flockId, String vaccineName, VaccineType vaccineType,
		String manufacturer, String batchNumber, Instant administeredAt, String dosage, VaccinationRoute route,
		String administeredBy, String notes, CareSourceType sourceType, Instant createdAt) {

	public static VaccinationResponse from(VaccinationEntity entity) {
		return new VaccinationResponse(entity.getId(), entity.getFlockId(), entity.getVaccineName(),
				entity.getVaccineType(), entity.getManufacturer(), entity.getBatchNumber(), entity.getAdministeredAt(),
				entity.getDosage(), entity.getRoute(), entity.getAdministeredBy(), entity.getNotes(),
				entity.getSourceType(), entity.getCreatedAt());
	}

}
