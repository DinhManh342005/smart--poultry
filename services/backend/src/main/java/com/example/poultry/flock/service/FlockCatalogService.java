package com.example.poultry.flock.service;

import com.example.poultry.flock.domain.FlockStatus;

public interface FlockCatalogService {

	void requireFlockExists(String flockId);

	FlockSummary getFlockSummary(String flockId);

	record FlockSummary(String id, String houseId, String code, FlockStatus status) {
	}

}
