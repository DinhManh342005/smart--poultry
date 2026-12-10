package com.example.poultry.flock.repository;

import java.util.Optional;

import com.example.poultry.flock.domain.FlockEntity;
import com.example.poultry.flock.domain.FlockStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface FlockRepository extends JpaRepository<FlockEntity, String>, JpaSpecificationExecutor<FlockEntity> {

	boolean existsByHouseIdAndCodeIgnoreCase(String houseId, String code);

	boolean existsByHouseIdAndStatus(String houseId, FlockStatus status);

	Optional<FlockEntity> findFirstByHouseIdAndStatusOrderByStartDateDesc(String houseId, FlockStatus status);

}
