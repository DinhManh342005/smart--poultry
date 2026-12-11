package com.example.poultry.media.repository;

import com.example.poultry.media.domain.MediaFileEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface MediaFileRepository
		extends JpaRepository<MediaFileEntity, String>, JpaSpecificationExecutor<MediaFileEntity> {

}
