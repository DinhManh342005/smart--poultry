package com.example.poultry.iot.repository;

import java.util.List;

import com.example.poultry.iot.domain.SensorReadingEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SensorReadingRepository
		extends JpaRepository<SensorReadingEntity, String>, JpaSpecificationExecutor<SensorReadingEntity> {

	boolean existsByDeviceIdAndMessageId(String deviceId, String messageId);

	@Query("""
			SELECT r FROM SensorReadingEntity r
			WHERE r.houseId = :houseId
			ORDER BY r.measuredAt DESC, r.receivedAt DESC
			""")
	List<SensorReadingEntity> findRecentByHouseId(@Param("houseId") String houseId,
			org.springframework.data.domain.Pageable pageable);

}
