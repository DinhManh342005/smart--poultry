package com.example.poultry.control.repository;

import java.util.Optional;

import com.example.poultry.control.domain.ControlModeEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ControlModeRepository extends JpaRepository<ControlModeEntity, String> {

	Optional<ControlModeEntity> findByHouseId(String houseId);

}
