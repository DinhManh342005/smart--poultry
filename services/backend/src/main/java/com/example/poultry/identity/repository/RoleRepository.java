package com.example.poultry.identity.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.domain.RoleEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoleRepository extends JpaRepository<RoleEntity, String> {

	Optional<RoleEntity> findByCode(RoleCode code);

	List<RoleEntity> findByCodeIn(Collection<RoleCode> codes);

}
