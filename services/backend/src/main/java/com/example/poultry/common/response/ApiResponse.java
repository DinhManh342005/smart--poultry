package com.example.poultry.common.response;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

import org.slf4j.MDC;

public record ApiResponse<T>(boolean success, T data, Map<String, Object> meta, ApiError error) {

	public static <T> ApiResponse<T> ok(T data) {
		Map<String, Object> meta = new LinkedHashMap<>();
		meta.put("timestamp", Instant.now().toString());
		String reqId = MDC.get("requestId");
		if (reqId != null && !reqId.isBlank()) {
			meta.put("requestId", reqId);
		}
		return new ApiResponse<>(true, data, meta, null);
	}

	public static <T> ApiResponse<T> ok(T data, Map<String, Object> meta) {
		return new ApiResponse<>(true, data, meta, null);
	}

	public static <T> ApiResponse<T> failure(ApiError error, String requestId) {
		String effectiveId = (requestId != null && !requestId.isBlank()) ? requestId : MDC.get("requestId");
		Map<String, Object> meta = new LinkedHashMap<>();
		meta.put("requestId", effectiveId == null ? "" : effectiveId);
		meta.put("timestamp", Instant.now().toString());
		return new ApiResponse<>(false, null, meta, error);
	}

}