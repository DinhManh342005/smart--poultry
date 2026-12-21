package com.example.poultry.iot.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import com.example.poultry.iot.domain.CommandSourceMode;
import com.example.poultry.iot.domain.CommandStatus;
import com.example.poultry.iot.domain.DeviceCommandEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeviceCommandRepository extends JpaRepository<DeviceCommandEntity, String> {

	Optional<DeviceCommandEntity> findByIdempotencyKey(String idempotencyKey);

	List<DeviceCommandEntity> findByDeviceIdAndStatusInOrderByIssuedAtAsc(String deviceId,
			Collection<CommandStatus> statuses);

	Optional<DeviceCommandEntity> findFirstByDeviceIdOrderByIssuedAtDesc(String deviceId);

	Optional<DeviceCommandEntity> findFirstByDeviceIdAndSourceModeOrderByIssuedAtDesc(String deviceId,
			CommandSourceMode sourceMode);

	Page<DeviceCommandEntity> findByDeviceIdOrderByIssuedAtDesc(String deviceId, Pageable pageable);

	Page<DeviceCommandEntity> findByDeviceIdInOrderByIssuedAtDesc(Collection<String> deviceIds, Pageable pageable);

	Page<DeviceCommandEntity> findAllByOrderByIssuedAtDesc(Pageable pageable);

}
