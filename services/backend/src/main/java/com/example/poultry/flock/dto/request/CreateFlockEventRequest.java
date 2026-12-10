package com.example.poultry.flock.dto.request;

import java.time.Instant;

import com.example.poultry.flock.domain.FlockEventType;
import com.example.poultry.flock.domain.FlockSourceType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateFlockEventRequest(@NotNull FlockEventType eventType, @NotNull @Min(0) Integer quantity,
		@NotNull Instant occurredAt, @Size(max = 1000) String reason, FlockSourceType sourceType) {

}
