package com.example.poultry.identity.repository;

import java.util.Collection;
import java.util.List;

import com.example.poultry.identity.domain.UserRoleEntity;
import com.example.poultry.identity.domain.UserRoleId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRoleRepository extends JpaRepository<UserRoleEntity, UserRoleId> {

	List<UserRoleEntity> findByIdUserId(String userId);

	List<UserRoleEntity> findByIdUserIdIn(Collection<String> userIds);

	void deleteByIdUserId(String userId);

}
