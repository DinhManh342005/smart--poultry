package com.example.poultry.identity.dto.response;

import java.time.Instant;
import java.util.List;

import com.example.poultry.identity.domain.RoleCode;

public record UserProfileResponse(String id, String username, String email, String fullName, String phone,
		String avatarUrl, boolean isActive, boolean isLocked, List<RoleCode> roles, List<String> houseAssignments,
		Instant lastLoginAt, Instant createdAt) {

}
