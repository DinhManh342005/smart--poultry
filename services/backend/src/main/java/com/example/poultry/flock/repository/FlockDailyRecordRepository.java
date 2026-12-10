package com.example.poultry.flock.repository;

import java.time.LocalDate;
import java.util.List;

import com.example.poultry.flock.domain.FlockDailyRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FlockDailyRecordRepository extends JpaRepository<FlockDailyRecordEntity, String> {

	boolean existsByFlockIdAndRecordDate(String flockId, LocalDate recordDate);

	List<FlockDailyRecordEntity> findByFlockIdOrderByRecordDateAsc(String flockId);

	List<FlockDailyRecordEntity> findByFlockIdAndRecordDateBetweenOrderByRecordDateAsc(String flockId, LocalDate from,
			LocalDate to);

	List<FlockDailyRecordEntity> findByFlockIdAndRecordDateGreaterThanEqualOrderByRecordDateAsc(String flockId,
			LocalDate from);

	List<FlockDailyRecordEntity> findByFlockIdAndRecordDateLessThanEqualOrderByRecordDateAsc(String flockId,
			LocalDate to);

}
