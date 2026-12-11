package com.example.poultry.control.controller;

import java.util.List;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.control.dto.request.AcceptRecommendationRequest;
import com.example.poultry.control.dto.request.RejectRecommendationRequest;
import com.example.poultry.control.dto.request.UpdateControlModeRequest;
import com.example.poultry.control.dto.request.UpsertControlPolicyRequest;
import com.example.poultry.control.dto.response.ControlDecisionResponse;
import com.example.poultry.control.dto.response.ControlModeResponse;
import com.example.poultry.control.dto.response.ControlPolicyResponse;
import com.example.poultry.control.dto.response.RecommendationDecisionResponse;
import com.example.poultry.control.service.ControlService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1")
public class ControlController {

	private final ControlService controlService;

	public ControlController(ControlService controlService) {
		this.controlService = controlService;
	}

	@GetMapping("/houses/{houseId}/control-mode")
	public ApiResponse<ControlModeResponse> getControlMode(@PathVariable String houseId) {
		return ApiResponse.ok(this.controlService.getControlMode(houseId));
	}

	@PutMapping("/houses/{houseId}/control-mode")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<ControlModeResponse> updateControlMode(@PathVariable String houseId,
			@Valid @RequestBody UpdateControlModeRequest request) {
		return ApiResponse.ok(this.controlService.updateControlMode(houseId, request));
	}

	@GetMapping("/houses/{houseId}/control-policies")
	public ApiResponse<List<ControlPolicyResponse>> listControlPolicies(@PathVariable String houseId) {
		return ApiResponse.ok(this.controlService.listControlPolicies(houseId));
	}

	@PostMapping("/houses/{houseId}/control-policies")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<ControlPolicyResponse> createControlPolicy(@PathVariable String houseId,
			@Valid @RequestBody UpsertControlPolicyRequest request) {
		return ApiResponse.ok(this.controlService.createControlPolicy(houseId, request));
	}

	@PutMapping("/houses/{houseId}/control-policies/{policyId}")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<ControlPolicyResponse> upsertControlPolicy(@PathVariable String houseId,
			@PathVariable String policyId, @Valid @RequestBody UpsertControlPolicyRequest request) {
		return ApiResponse.ok(this.controlService.upsertControlPolicy(houseId, policyId, request));
	}

	@GetMapping("/houses/{houseId}/recommendations")
	public ApiResponse<List<ControlDecisionResponse>> listHouseRecommendations(@PathVariable String houseId,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit) {
		return ApiResponse.ok(this.controlService.listHouseDecisions(houseId, limit));
	}

	@PostMapping("/recommendations/{recommendationId}/accept")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<RecommendationDecisionResponse> acceptRecommendation(@PathVariable String recommendationId,
			@RequestBody(required = false) @Valid AcceptRecommendationRequest request) {
		return ApiResponse.ok(this.controlService.acceptRecommendation(recommendationId, request));
	}

	@PostMapping("/recommendations/{recommendationId}/reject")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<RecommendationDecisionResponse> rejectRecommendation(@PathVariable String recommendationId,
			@RequestBody(required = false) @Valid RejectRecommendationRequest request) {
		return ApiResponse.ok(this.controlService.rejectRecommendation(recommendationId, request));
	}

}
