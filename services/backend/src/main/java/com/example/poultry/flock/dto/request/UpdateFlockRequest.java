package com.example.poultry.flock.dto.request;

import com.example.poultry.flock.domain.FlockStatus;
import jakarta.validation.constraints.Size;

public record UpdateFlockRequest(@Size(max = 100) String breedType, FlockStatus status,
		@Size(max = 2000) String notes) {

}
