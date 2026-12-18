package com.example.poultry.farm.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import com.example.poultry.farm.domain.HouseDeviceEntity;
import com.example.poultry.farm.domain.HouseDeviceId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HouseDeviceRepository extends JpaRepository<HouseDeviceEntity, HouseDeviceId> {

	long countByIdHouseId(String houseId);

	List<HouseDeviceEntity> findByIdHouseId(String houseId);

	List<HouseDeviceEntity> findByIdHouseIdIn(Collection<String> houseIds);

	Optional<HouseDeviceEntity> findFirstByIdDeviceId(String deviceId);

	List<HouseDeviceEntity> findByIdDeviceIdIn(Collection<String> deviceIds);

	void deleteByIdDeviceId(String deviceId);

}
