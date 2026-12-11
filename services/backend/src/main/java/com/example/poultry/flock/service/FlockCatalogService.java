package com.example.poultry.flock.service;

import java.util.Optional;

import com.example.poultry.flock.domain.FlockStage;
import com.example.poultry.flock.domain.FlockStatus;

public interface FlockCatalogService {

	void requireFlockExists(String flockId);

	FlockSummary getFlockSummary(String flockId);

	Optional<ActiveFlockContext> findActiveFlockContextByHouseId(String houseId);

	record FlockSummary(String id, String houseId, String code, FlockStatus status) {
	}

	record ActiveFlockContext(String flockId, String code, int ageInDays, FlockStage stage) {
	}

}
