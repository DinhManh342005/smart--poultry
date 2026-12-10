package com.example.poultry.knowledge.dto.request;

import java.util.List;

import com.example.poultry.knowledge.domain.ApplicableStage;
import com.example.poultry.knowledge.domain.KnowledgeCategory;
import com.example.poultry.knowledge.domain.KnowledgeSourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateKnowledgeArticleRequest(@NotBlank @Size(max = 500) String title, @Size(max = 500) String slug,
		@NotBlank String content, @NotNull KnowledgeCategory category, List<ApplicableStage> applicableStages,
		@NotBlank @Size(max = 500) String sourceReference, @NotNull KnowledgeSourceType sourceType,
		List<@Size(max = 50) String> tags, Boolean published) {

}
