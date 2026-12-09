package com.example.poultry.farm.repository;

import java.util.List;
import java.util.Optional;

import com.example.poultry.farm.domain.HouseThresholdEntity;
import com.example.poultry.farm.domain.ThresholdMetric;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HouseThresholdRepository extends JpaRepository<HouseThresholdEntity, String> {

	List<HouseThresholdEntity> findByHouseIdOrderByMetricAsc(String houseId);

	Optional<HouseThresholdEntity> findByHouseIdAndMetric(String houseId, ThresholdMetric metric);

}
