package com.example.poultry.media.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.media.domain.MediaUploadStatus;

public record UploadTicketResponse(String mediaId, String objectKey, String uploadUrl,
		Map<String, String> requiredHeaders, Instant expiresAt, MediaUploadStatus status) {

}
