package com.example.poultry.flock.repository;

import java.util.List;

import com.example.poultry.flock.domain.FlockEventEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FlockEventRepository extends JpaRepository<FlockEventEntity, String> {

	List<FlockEventEntity> findByFlockIdOrderByOccurredAtDesc(String flockId);

}
