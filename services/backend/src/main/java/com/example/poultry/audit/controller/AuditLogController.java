package com.example.poultry.audit.controller;

import com.example.poultry.audit.dto.response.AuditLogResponse;
import com.example.poultry.audit.service.AuditService;
import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/admin/audit-logs")
@PreAuthorize("hasRole('ADMIN')")
public class AuditLogController {

	private final AuditService auditService;

	public AuditLogController(AuditService auditService) {
		this.auditService = auditService;
	}

	@GetMapping
	public ApiResponse<PageResponse<AuditLogResponse>> listAuditLogs(@RequestParam(required = false) String actorId,
			@RequestParam(required = false) String resourceType, @RequestParam(required = false) String action,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
		return ApiResponse.ok(this.auditService.listAuditLogs(actorId, resourceType, action, pageable));
	}

}
