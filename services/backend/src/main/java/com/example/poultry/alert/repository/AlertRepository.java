package com.example.poultry.alert.repository;

import java.time.Instant;
import java.util.Collection;
import java.util.Optional;

import com.example.poultry.alert.domain.AlertEntity;
import com.example.poultry.alert.domain.AlertStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface AlertRepository extends JpaRepository<AlertEntity, String>, JpaSpecificationExecutor<AlertEntity> {

	Optional<AlertEntity> findFirstByDeduplicationKeyAndStatusInOrderByCreatedAtDesc(String deduplicationKey,
			Collection<AlertStatus> statuses);

	Optional<AlertEntity> findFirstByDeduplicationKeyAndCreatedAtAfterOrderByCreatedAtDesc(String deduplicationKey,
			Instant createdAfter);

}
