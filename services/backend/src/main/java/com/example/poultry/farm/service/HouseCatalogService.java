package com.example.poultry.farm.service;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.example.poultry.farm.domain.HouseStatus;

public interface HouseCatalogService {

	void requireHouseExists(String houseId);

	HouseSummary getHouseSummary(String houseId);

	List<HouseThresholdSnapshot> getHouseThresholds(String houseId);

	Optional<String> resolveHouseId(String houseIdOrCode);

	void requireHousesExist(Collection<String> houseIds);

	void assignDeviceToHouse(String houseId, String deviceId, String zoneId);

	List<String> listDeviceIdsByHouseId(String houseId);

	List<String> listDeviceIdsByHouseIds(Collection<String> houseIds);

	Optional<HouseDeviceLink> findHouseLinkByDeviceId(String deviceId);

	Map<String, HouseDeviceLink> findHouseLinksByDeviceIds(Collection<String> deviceIds);

	record HouseSummary(String id, String code, String name, int capacity, HouseStatus status) {
	}

	record HouseThresholdSnapshot(String metric, BigDecimal minNormal, BigDecimal maxNormal, BigDecimal minAttention,
			BigDecimal maxAttention, BigDecimal minCritical, BigDecimal maxCritical, String unit) {
	}

	record HouseDeviceLink(String houseId, String zoneId) {
	}

}
