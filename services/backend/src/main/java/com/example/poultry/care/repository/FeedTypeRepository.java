package com.example.poultry.care.repository;

import java.util.List;

import com.example.poultry.care.domain.FeedTypeEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedTypeRepository extends JpaRepository<FeedTypeEntity, String> {

	boolean existsByCodeIgnoreCase(String code);

	List<FeedTypeEntity> findByActiveTrueOrderByNameAsc();

	List<FeedTypeEntity> findAllByOrderByNameAsc();

}
