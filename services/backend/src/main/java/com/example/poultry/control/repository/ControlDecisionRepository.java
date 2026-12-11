package com.example.poultry.control.repository;

import java.util.List;

import com.example.poultry.control.domain.ControlDecisionEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ControlDecisionRepository extends JpaRepository<ControlDecisionEntity, String> {

	List<ControlDecisionEntity> findByHouseIdOrderByCreatedAtDesc(String houseId, Pageable pageable);

	Page<ControlDecisionEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);

}
