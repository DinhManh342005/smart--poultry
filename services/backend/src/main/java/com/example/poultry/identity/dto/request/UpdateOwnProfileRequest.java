package com.example.poultry.identity.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

public record UpdateOwnProfileRequest(@Email @Size(max = 255) String email, @Size(max = 255) String fullName,
		@Size(max = 50) String phone, @Size(max = 500) String avatarUrl) {

}
