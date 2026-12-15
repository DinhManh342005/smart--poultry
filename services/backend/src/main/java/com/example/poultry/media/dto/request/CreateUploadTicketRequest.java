package com.example.poultry.media.dto.request;

import java.time.Instant;

import com.example.poultry.media.domain.MediaSourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

public record CreateUploadTicketRequest(@NotBlank String originalFilename, @NotBlank String contentType,
		@Positive long fileSize, String houseId, String flockId, MediaSourceType sourceType, String sourceDataset,
		Instant capturedAt) {

}
