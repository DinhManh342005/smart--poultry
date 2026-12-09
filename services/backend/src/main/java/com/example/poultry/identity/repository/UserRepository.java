package com.example.poultry.identity.repository;

import java.util.Optional;

import com.example.poultry.identity.domain.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<UserEntity, String> {

	Optional<UserEntity> findByUsernameIgnoreCase(String username);

	Optional<UserEntity> findByEmailIgnoreCase(String email);

	boolean existsByUsernameIgnoreCase(String username);

	boolean existsByEmailIgnoreCase(String email);

}
