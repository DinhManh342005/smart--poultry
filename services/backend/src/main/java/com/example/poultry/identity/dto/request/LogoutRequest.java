package com.example.poultry.identity.dto.request;

import jakarta.validation.constraints.Size;

public record LogoutRequest(@Size(max = 512) String refreshToken) {

}
