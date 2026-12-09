package com.example.poultry.identity.controller;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.identity.dto.request.UpdateOwnProfileRequest;
import com.example.poultry.identity.dto.response.UserProfileResponse;
import com.example.poultry.identity.service.IdentityService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
public class UserProfileController {

	private final IdentityService identityService;

	public UserProfileController(IdentityService identityService) {
		this.identityService = identityService;
	}

	@GetMapping("/me")
	public ApiResponse<UserProfileResponse> getMyProfile() {
		String userId = SecurityUtils.requireCurrentUser().userId();
		return ApiResponse.ok(this.identityService.getCurrentProfile(userId));
	}

	@PatchMapping("/me")
	public ApiResponse<UserProfileResponse> updateMyProfile(@Valid @RequestBody UpdateOwnProfileRequest request) {
		String userId = SecurityUtils.requireCurrentUser().userId();
		return ApiResponse.ok(this.identityService.updateCurrentProfile(userId, request));
	}

}
