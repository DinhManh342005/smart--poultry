package com.example.poultry.common.response;

import java.time.Instant;
import java.util.Map;

public record ApiResponse<T>(
        boolean success,
        T data,
        Map<String, Object> meta,
        ApiError error) {

    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(true, data, Map.of("timestamp", Instant.now().toString()), null);
    }

    public static <T> ApiResponse<T> ok(T data, Map<String, Object> meta) {
        return new ApiResponse<>(true, data, meta, null);
    }

    public static <T> ApiResponse<T> failure(ApiError error, String requestId) {
        return new ApiResponse<>(false, null, Map.of("requestId", requestId == null ? "" : requestId), error);
    }
}