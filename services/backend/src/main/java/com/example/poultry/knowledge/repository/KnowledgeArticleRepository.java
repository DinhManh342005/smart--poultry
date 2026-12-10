package com.example.poultry.knowledge.repository;

import java.util.Optional;

import com.example.poultry.knowledge.domain.KnowledgeArticleEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface KnowledgeArticleRepository
		extends JpaRepository<KnowledgeArticleEntity, String>, JpaSpecificationExecutor<KnowledgeArticleEntity> {

	boolean existsBySlugIgnoreCase(String slug);

	Optional<KnowledgeArticleEntity> findBySlugIgnoreCase(String slug);

}
