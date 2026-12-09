package com.example.poultry.identity.dto.request;

import java.util.Set;

import com.example.poultry.identity.domain.RoleCode;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

public record CreateUserRequest(@NotBlank @Size(min = 3, max = 100) String username,
		@NotBlank @Email @Size(max = 255) String email, @NotBlank @Size(min = 8, max = 100) String password,
		@Size(max = 255) String fullName, @Size(max = 50) String phone, @NotEmpty Set<RoleCode> roles,
		Set<String> houseIds) {

}
