package com.example.poultry.aiintegration.repository;

import java.util.List;

import com.example.poultry.aiintegration.domain.AnalysisJobEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AnalysisJobRepository extends JpaRepository<AnalysisJobEntity, String> {

	List<AnalysisJobEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);

}
