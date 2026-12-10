package com.example.poultry.care.repository;

import java.util.List;

import com.example.poultry.care.domain.CareRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CareRecordRepository extends JpaRepository<CareRecordEntity, String> {

	List<CareRecordEntity> findByFlockIdOrderByCompletedAtDesc(String flockId);

	List<CareRecordEntity> findByScheduleIdOrderByCompletedAtDesc(String scheduleId);

}
