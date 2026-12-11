package com.example.poultry.control.dto.request;

import java.util.Map;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpsertControlPolicyRequest(@NotBlank @Size(max = 255) String name, @NotNull Map<String, Object> config,
		@NotNull Map<String, Object> safetyBounds, Boolean active) {

}
