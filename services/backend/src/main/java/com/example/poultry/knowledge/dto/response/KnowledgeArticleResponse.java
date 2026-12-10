package com.example.poultry.knowledge.dto.response;

import java.time.Instant;
import java.util.List;

import com.example.poultry.knowledge.domain.KnowledgeArticleEntity;
import com.example.poultry.knowledge.domain.KnowledgeCategory;
import com.example.poultry.knowledge.domain.KnowledgeSourceType;

public record KnowledgeArticleResponse(String id, String title, String slug, String content, KnowledgeCategory category,
		List<String> applicableStages, String sourceReference, KnowledgeSourceType sourceType, List<String> tags,
		boolean published, boolean referenceOnly, Instant publishedAt, Instant lastReviewedAt, String reviewedBy,
		String createdBy, Instant createdAt, Instant updatedAt) {

	public static KnowledgeArticleResponse from(KnowledgeArticleEntity entity) {
		return new KnowledgeArticleResponse(entity.getId(), entity.getTitle(), entity.getSlug(), entity.getContent(),
				entity.getCategory(), entity.getApplicableStages() == null ? List.of() : entity.getApplicableStages(),
				entity.getSourceReference(), entity.getSourceType(),
				entity.getTags() == null ? List.of() : entity.getTags(), entity.isPublished(), true,
				entity.getPublishedAt(), entity.getLastReviewedAt(), entity.getReviewedBy(), entity.getCreatedBy(),
				entity.getCreatedAt(), entity.getUpdatedAt());
	}

}
