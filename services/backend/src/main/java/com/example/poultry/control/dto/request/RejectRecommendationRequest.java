package com.example.poultry.control.dto.request;

import jakarta.validation.constraints.Size;

public record RejectRecommendationRequest(@Size(max = 500) String reason) {

}
