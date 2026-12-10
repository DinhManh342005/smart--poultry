package com.example.poultry.farm.service;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.example.poultry.farm.domain.HouseStatus;

public interface HouseCatalogService {

	void requireHouseExists(String houseId);

	HouseSummary getHouseSummary(String houseId);

	Optional<String> resolveHouseId(String houseIdOrCode);

	void requireHousesExist(Collection<String> houseIds);

	void assignDeviceToHouse(String houseId, String deviceId, String zoneId);

	List<String> listDeviceIdsByHouseId(String houseId);

	Optional<HouseDeviceLink> findHouseLinkByDeviceId(String deviceId);

	Map<String, HouseDeviceLink> findHouseLinksByDeviceIds(Collection<String> deviceIds);

	record HouseSummary(String id, String code, String name, int capacity, HouseStatus status) {
	}

	record HouseDeviceLink(String houseId, String zoneId) {
	}

}
