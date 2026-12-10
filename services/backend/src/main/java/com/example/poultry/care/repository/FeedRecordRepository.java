package com.example.poultry.care.repository;

import java.time.LocalDate;
import java.util.List;

import com.example.poultry.care.domain.FeedRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedRecordRepository extends JpaRepository<FeedRecordEntity, String> {

	List<FeedRecordEntity> findByFlockIdOrderByRecordDateDescCreatedAtDesc(String flockId);

	List<FeedRecordEntity> findByFlockIdAndRecordDateBetweenOrderByRecordDateDescCreatedAtDesc(String flockId,
			LocalDate from, LocalDate to);

}
