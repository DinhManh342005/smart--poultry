package com.example.poultry.farm.repository;

import com.example.poultry.farm.domain.FarmEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface FarmRepository extends JpaRepository<FarmEntity, String>, JpaSpecificationExecutor<FarmEntity> {

	boolean existsByCodeIgnoreCase(String code);

}
