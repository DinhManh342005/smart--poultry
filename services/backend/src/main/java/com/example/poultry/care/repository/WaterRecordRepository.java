package com.example.poultry.care.repository;

import java.time.LocalDate;
import java.util.List;

import com.example.poultry.care.domain.WaterRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WaterRecordRepository extends JpaRepository<WaterRecordEntity, String> {

	List<WaterRecordEntity> findByFlockIdOrderByRecordDateDescCreatedAtDesc(String flockId);

	List<WaterRecordEntity> findByFlockIdAndRecordDateBetweenOrderByRecordDateDescCreatedAtDesc(String flockId,
			LocalDate from, LocalDate to);

}
