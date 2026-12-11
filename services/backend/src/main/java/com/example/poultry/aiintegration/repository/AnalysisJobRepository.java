package com.example.poultry.aiintegration.repository;

import com.example.poultry.aiintegration.domain.AnalysisJobEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AnalysisJobRepository extends JpaRepository<AnalysisJobEntity, String> {

}
