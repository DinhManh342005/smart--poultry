package com.example.poultry.care.dto.request;

import java.time.Instant;

import com.example.poultry.care.domain.CareResult;
import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateCareRecordRequest(@NotNull Instant completedAt, @NotNull CareResult result,
		@JsonAlias("notes") @Size(max = 2000) String note) {

}
