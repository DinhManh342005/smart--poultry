package com.example.poultry.farm.service;

import java.util.List;

public interface LatestSensorProvider {

	List<?> findLatestSensorsForHouse(String houseId);

}
