package com.example.poultry.media.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

import com.example.poultry.media.domain.MediaFileEntity;
import com.example.poultry.media.domain.MediaSourceType;
import com.example.poultry.media.domain.MediaStorageProvider;
import com.example.poultry.media.domain.MediaTypeKind;
import com.example.poultry.media.domain.MediaUploadStatus;

public record MediaFileResponse(String id, String storageKey, String originalFilename, MediaTypeKind mediaType,
		String mimeType, long fileSize, MediaStorageProvider storageProvider, MediaUploadStatus status, Integer width,
		Integer height, BigDecimal durationSeconds, String houseId, String flockId, MediaSourceType sourceType,
		String sourceDataset, Instant capturedAt, String uploadedBy, Instant createdAt) {

	public static MediaFileResponse from(MediaFileEntity entity) {
		return new MediaFileResponse(entity.getId(), entity.getStorageKey(), entity.getOriginalFilename(),
				entity.getMediaType(), entity.getMimeType(), entity.getFileSize(), entity.getStorageProvider(),
				entity.getUploadStatus(), entity.getWidth(), entity.getHeight(), entity.getDurationSeconds(),
				entity.getHouseId(), entity.getFlockId(), entity.getSourceType(), entity.getSourceDataset(),
				entity.getCapturedAt(), entity.getUploadedBy(), entity.getCreatedAt());
	}

}
