package com.example.poultry.iot.dto.request;

import java.time.Instant;
import java.util.List;

import com.example.poultry.iot.domain.TelemetrySourceType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record IngestTelemetryRequest(@NotBlank @Size(max = 100) String deviceId,
		@NotBlank @Size(max = 100) String houseId, @Size(max = 50) String zoneId,
		@NotBlank @Size(max = 100) String messageId, @NotNull Instant measuredAt, Instant receivedAt,
		@NotNull TelemetrySourceType sourceType,
		@NotEmpty @Size(max = 20) List<@Valid TelemetryReadingItemRequest> readings) {

}
