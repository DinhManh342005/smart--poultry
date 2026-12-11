package com.example.poultry.aiintegration.repository;

import java.util.Optional;

import com.example.poultry.aiintegration.domain.AnalysisResultEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AnalysisResultRepository extends JpaRepository<AnalysisResultEntity, String> {

	Optional<AnalysisResultEntity> findFirstByJobIdOrderByCreatedAtDesc(String jobId);

}
