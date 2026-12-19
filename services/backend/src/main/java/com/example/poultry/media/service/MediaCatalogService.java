package com.example.poultry.media.service;

import java.math.BigDecimal;
import java.nio.file.Path;

import com.example.poultry.media.domain.MediaSourceType;
import com.example.poultry.media.domain.MediaStorageProvider;
import com.example.poultry.media.domain.MediaTypeKind;
import com.example.poultry.media.domain.MediaUploadStatus;

public interface MediaCatalogService {

	MediaSummary getMediaSummary(String mediaId);

	String generatePresignedGetUrl(String mediaId);

	void updateMediaMetadata(String mediaId, Integer width, Integer height, BigDecimal durationSeconds);

	record MediaSummary(String id, String storageKey, Path absolutePath, MediaTypeKind mediaType,
			MediaStorageProvider storageProvider, MediaUploadStatus uploadStatus, String houseId, String flockId,
			MediaSourceType sourceType, String uploadedBy) {
	}

}
