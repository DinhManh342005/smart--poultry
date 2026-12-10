package com.example.poultry.knowledge.dto.request;

import java.util.List;

import com.example.poultry.knowledge.domain.ApplicableStage;
import com.example.poultry.knowledge.domain.KnowledgeCategory;
import com.example.poultry.knowledge.domain.KnowledgeSourceType;
import jakarta.validation.constraints.Size;

public record UpdateKnowledgeArticleRequest(@Size(max = 500) String title, String content, KnowledgeCategory category,
		List<ApplicableStage> applicableStages, @Size(max = 500) String sourceReference, KnowledgeSourceType sourceType,
		List<@Size(max = 50) String> tags, Boolean published) {

}
