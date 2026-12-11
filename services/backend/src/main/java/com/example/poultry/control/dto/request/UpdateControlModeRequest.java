package com.example.poultry.control.dto.request;

import com.example.poultry.control.domain.ControlModeType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateControlModeRequest(@NotNull ControlModeType mode, @Size(max = 36) String policyId, Boolean enabled,
		@Size(max = 36) String actorId) {

}
