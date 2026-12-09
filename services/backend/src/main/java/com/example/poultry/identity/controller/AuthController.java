package com.example.poultry.identity.controller;

import java.util.Map;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.identity.dto.request.LoginRequest;
import com.example.poultry.identity.dto.request.LogoutRequest;
import com.example.poultry.identity.dto.response.LoginResponse;
import com.example.poultry.identity.service.IdentityService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

	private final IdentityService identityService;

	public AuthController(IdentityService identityService) {
		this.identityService = identityService;
	}

	@PostMapping("/login")
	public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
		return ApiResponse.ok(this.identityService.login(request));
	}

	@PostMapping("/logout")
	public ApiResponse<Map<String, Object>> logout(@RequestBody(required = false) @Valid LogoutRequest request) {
		return ApiResponse.ok(Map.of());
	}

}
