package com.example.poultry.identity.repository;

import java.util.Collection;
import java.util.List;

import com.example.poultry.identity.domain.UserHouseAssignmentEntity;
import com.example.poultry.identity.domain.UserHouseAssignmentId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserHouseAssignmentRepository extends JpaRepository<UserHouseAssignmentEntity, UserHouseAssignmentId> {

	List<UserHouseAssignmentEntity> findByIdUserId(String userId);

	List<UserHouseAssignmentEntity> findByIdUserIdIn(Collection<String> userIds);

	void deleteByIdUserId(String userId);

}
