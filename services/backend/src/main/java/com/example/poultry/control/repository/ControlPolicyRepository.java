package com.example.poultry.control.repository;

import java.util.List;
import java.util.Optional;

import com.example.poultry.control.domain.ControlPolicyEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ControlPolicyRepository extends JpaRepository<ControlPolicyEntity, String> {

	List<ControlPolicyEntity> findByHouseIdOrderByVersionDescCreatedAtDesc(String houseId);

	List<ControlPolicyEntity> findByHouseIdAndActiveTrue(String houseId);

	Optional<ControlPolicyEntity> findFirstByHouseIdAndActiveTrueOrderByVersionDesc(String houseId);

}
