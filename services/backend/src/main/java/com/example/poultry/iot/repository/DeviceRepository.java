package com.example.poultry.iot.repository;

import java.util.Optional;

import com.example.poultry.iot.domain.DeviceEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface DeviceRepository extends JpaRepository<DeviceEntity, String>, JpaSpecificationExecutor<DeviceEntity> {

	boolean existsByDeviceCodeIgnoreCase(String deviceCode);

	Optional<DeviceEntity> findByDeviceCodeIgnoreCase(String deviceCode);

}
