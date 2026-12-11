package com.example.poultry.alert.dto.request;

import jakarta.validation.constraints.Size;

public record AcknowledgeAlertRequest(@Size(max = 36) String actorId) {

}
