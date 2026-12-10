package com.example.poultry.care.repository;

import java.util.List;

import com.example.poultry.care.domain.VaccinationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VaccinationRepository extends JpaRepository<VaccinationEntity, String> {

	List<VaccinationEntity> findByFlockIdOrderByAdministeredAtDesc(String flockId);

}
