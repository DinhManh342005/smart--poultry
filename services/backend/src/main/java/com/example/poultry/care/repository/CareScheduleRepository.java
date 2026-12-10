package com.example.poultry.care.repository;

import java.util.List;

import com.example.poultry.care.domain.CareScheduleEntity;
import com.example.poultry.care.domain.CareScheduleStatus;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CareScheduleRepository extends JpaRepository<CareScheduleEntity, String> {

	List<CareScheduleEntity> findByFlockIdOrderByScheduledAtAsc(String flockId);

	List<CareScheduleEntity> findByFlockIdAndStatusOrderByScheduledAtAsc(String flockId, CareScheduleStatus status);

}
