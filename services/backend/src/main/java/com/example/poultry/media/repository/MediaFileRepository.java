package com.example.poultry.media.repository;

import java.time.Instant;
import java.util.List;

import com.example.poultry.media.domain.MediaFileEntity;
import com.example.poultry.media.domain.MediaUploadStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface MediaFileRepository
		extends JpaRepository<MediaFileEntity, String>, JpaSpecificationExecutor<MediaFileEntity> {

	List<MediaFileEntity> findByUploadStatusAndCreatedAtBefore(MediaUploadStatus uploadStatus, Instant cutoff);

}
