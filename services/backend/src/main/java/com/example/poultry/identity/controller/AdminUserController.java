package com.example.poultry.identity.controller;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.identity.dto.request.CreateUserRequest;
import com.example.poultry.identity.dto.request.UpdateUserRequest;
import com.example.poultry.identity.dto.request.UpdateUserStatusRequest;
import com.example.poultry.identity.dto.response.UserProfileResponse;
import com.example.poultry.identity.service.IdentityService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

	private final IdentityService identityService;

	public AdminUserController(IdentityService identityService) {
		this.identityService = identityService;
	}

	@GetMapping
	public ApiResponse<PageResponse<UserProfileResponse>> listUsers(@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
		return ApiResponse.ok(this.identityService.listUsers(pageable));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ApiResponse<UserProfileResponse> createUser(@Valid @RequestBody CreateUserRequest request) {
		String actorId = SecurityUtils.requireCurrentUser().userId();
		return ApiResponse.ok(this.identityService.createUser(request, actorId));
	}

	@PatchMapping("/{userId}")
	public ApiResponse<UserProfileResponse> updateUser(@PathVariable String userId,
			@Valid @RequestBody UpdateUserRequest request) {
		String actorId = SecurityUtils.requireCurrentUser().userId();
		return ApiResponse.ok(this.identityService.updateUser(userId, request, actorId));
	}

	@PatchMapping("/{userId}/status")
	public ApiResponse<UserProfileResponse> updateUserStatus(@PathVariable String userId,
			@Valid @RequestBody UpdateUserStatusRequest request) {
		String actorId = SecurityUtils.requireCurrentUser().userId();
		return ApiResponse.ok(this.identityService.updateUserStatus(userId, request, actorId));
	}

}
