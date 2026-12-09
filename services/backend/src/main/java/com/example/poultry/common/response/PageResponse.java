package com.example.poultry.common.response;

import java.util.List;

import org.springframework.data.domain.Page;

public record PageResponse<T>(List<T> content, long totalElements, int totalPages, int page, int size) {

	public static <T> PageResponse<T> from(Page<T> springPage) {
		return new PageResponse<>(springPage.getContent(), springPage.getTotalElements(), springPage.getTotalPages(),
				springPage.getNumber(), springPage.getSize());
	}

}
