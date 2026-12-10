package com.example.poultry.knowledge.controller;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.knowledge.domain.KnowledgeCategory;
import com.example.poultry.knowledge.dto.request.CreateKnowledgeArticleRequest;
import com.example.poultry.knowledge.dto.request.UpdateKnowledgeArticleRequest;
import com.example.poultry.knowledge.dto.response.KnowledgeArticleResponse;
import com.example.poultry.knowledge.service.KnowledgeService;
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
@RequestMapping("/api/v1/knowledge-articles")
public class KnowledgeController {

	private final KnowledgeService knowledgeService;

	public KnowledgeController(KnowledgeService knowledgeService) {
		this.knowledgeService = knowledgeService;
	}

	@GetMapping
	public ApiResponse<PageResponse<KnowledgeArticleResponse>> listArticles(
			@RequestParam(required = false) KnowledgeCategory category,
			@RequestParam(name = "q", required = false) String queryText,
			@RequestParam(defaultValue = "true") boolean publishedOnly,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "updatedAt"));
		return ApiResponse.ok(this.knowledgeService.listArticles(category, queryText, publishedOnly, pageable));
	}

	@GetMapping("/{idOrSlug}")
	public ApiResponse<KnowledgeArticleResponse> getArticle(@PathVariable String idOrSlug) {
		return ApiResponse.ok(this.knowledgeService.getArticle(idOrSlug));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<KnowledgeArticleResponse> createArticle(
			@Valid @RequestBody CreateKnowledgeArticleRequest request) {
		return ApiResponse.ok(this.knowledgeService.createArticle(request));
	}

	@PatchMapping("/{articleId}")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER')")
	public ApiResponse<KnowledgeArticleResponse> updateArticle(@PathVariable String articleId,
			@Valid @RequestBody UpdateKnowledgeArticleRequest request) {
		return ApiResponse.ok(this.knowledgeService.updateArticle(articleId, request));
	}

}
