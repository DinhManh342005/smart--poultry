package com.example.poultry.farm.repository;

import com.example.poultry.farm.domain.HouseEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface HouseRepository extends JpaRepository<HouseEntity, String>, JpaSpecificationExecutor<HouseEntity> {

	boolean existsByFarmIdAndCodeIgnoreCase(String farmId, String code);

}
