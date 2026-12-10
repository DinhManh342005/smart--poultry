package com.example.poultry.farm.service;

import java.util.Optional;

public interface ActiveFlockProvider {

	Optional<?> findActiveFlockForHouse(String houseId);

}
