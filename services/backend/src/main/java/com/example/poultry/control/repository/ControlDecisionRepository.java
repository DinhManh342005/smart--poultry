package com.example.poultry.control.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import com.example.poultry.control.domain.ControlDecisionEntity;
import com.example.poultry.control.domain.ControlModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ControlDecisionRepository extends JpaRepository<ControlDecisionEntity, String> {

	List<ControlDecisionEntity> findByHouseIdOrderByCreatedAtDesc(String houseId, Pageable pageable);

	List<ControlDecisionEntity> findByHouseIdInOrderByCreatedAtDesc(Collection<String> houseIds, Pageable pageable);

	Optional<ControlDecisionEntity> findFirstByHouseIdAndModeAndExecutedTrueOrderByCreatedAtDesc(String houseId,
			ControlModeType mode);

	Page<ControlDecisionEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);

}
