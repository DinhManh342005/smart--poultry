package com.example.poultry.alert.dto.request;

import com.example.poultry.alert.domain.AlertStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateAlertStatusRequest(@NotNull AlertStatus status, @Size(max = 36) String actorId) {

}
