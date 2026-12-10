package com.example.poultry.care.dto.request;

import java.time.Instant;

import com.example.poultry.care.domain.CareFrequency;
import com.example.poultry.care.domain.CareSourceType;
import com.example.poultry.care.domain.CareType;
import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateCareScheduleRequest(@NotBlank @Size(max = 255) String title,
		@JsonAlias("careType") @NotNull CareType type, @NotNull Instant scheduledAt, CareFrequency frequency,
		@JsonAlias("assigneeId") @Size(max = 36) String assignee, @Size(max = 2000) String description,
		CareSourceType sourceType) {

}
