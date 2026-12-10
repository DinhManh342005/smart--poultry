package com.example.poultry.knowledge.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.knowledge.domain.ApplicableStage;
import com.example.poultry.knowledge.domain.KnowledgeArticleEntity;
import com.example.poultry.knowledge.domain.KnowledgeCategory;
import com.example.poultry.knowledge.dto.request.CreateKnowledgeArticleRequest;
import com.example.poultry.knowledge.dto.request.UpdateKnowledgeArticleRequest;
import com.example.poultry.knowledge.dto.response.KnowledgeArticleResponse;
import com.example.poultry.knowledge.repository.KnowledgeArticleRepository;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class KnowledgeService {

	private static final Logger log = LoggerFactory.getLogger(KnowledgeService.class);

	private final KnowledgeArticleRepository articleRepository;

	public KnowledgeService(KnowledgeArticleRepository articleRepository) {
		this.articleRepository = articleRepository;
	}

	@Transactional(readOnly = true)
	public PageResponse<KnowledgeArticleResponse> listArticles(KnowledgeCategory category, String queryText,
			boolean publishedOnly, Pageable pageable) {
		Specification<KnowledgeArticleEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (publishedOnly) {
				predicates.add(cb.isTrue(root.get("published")));
			}
			if (category != null) {
				predicates.add(cb.equal(root.get("category"), category));
			}
			if (queryText != null && !queryText.isBlank()) {
				String pattern = "%" + queryText.trim().toLowerCase(Locale.ROOT) + "%";
				predicates.add(cb.or(cb.like(cb.lower(root.get("title")), pattern),
						cb.like(cb.lower(root.get("content")), pattern)));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};
		return PageResponse.from(this.articleRepository.findAll(spec, pageable).map(KnowledgeArticleResponse::from));
	}

	@Transactional(readOnly = true)
	public KnowledgeArticleResponse getArticle(String idOrSlug) {
		KnowledgeArticleEntity entity = this.articleRepository.findById(idOrSlug)
			.or(() -> this.articleRepository.findBySlugIgnoreCase(idOrSlug.trim()))
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Knowledge article not found"));
		return KnowledgeArticleResponse.from(entity);
	}

	@Transactional
	public KnowledgeArticleResponse createArticle(CreateKnowledgeArticleRequest request) {
		String slug = (request.slug() != null && !request.slug().isBlank()) ? normalizeSlug(request.slug())
				: normalizeSlug(request.title());
		if (this.articleRepository.existsBySlugIgnoreCase(slug)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "Knowledge article slug already exists: " + slug);
		}
		String actorId = SecurityUtils.requireCurrentUser().userId();
		List<String> stages = mapStages(request.applicableStages());
		List<String> tags = sanitizeTags(request.tags());
		boolean isPublished = request.published() == null || request.published();

		KnowledgeArticleEntity entity = new KnowledgeArticleEntity(UuidV7Generator.generate(), request.title().trim(),
				slug, request.content(), request.category(), stages, request.sourceReference().trim(),
				request.sourceType(), tags, isPublished, actorId);
		this.articleRepository.save(entity);
		log.info("Created knowledge article {} ({})", entity.getId(), entity.getSlug());
		return KnowledgeArticleResponse.from(entity);
	}

	@Transactional
	public KnowledgeArticleResponse updateArticle(String articleId, UpdateKnowledgeArticleRequest request) {
		KnowledgeArticleEntity entity = this.articleRepository.findById(articleId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Knowledge article not found"));
		String actorId = SecurityUtils.requireCurrentUser().userId();
		List<String> stages = request.applicableStages() == null ? null : mapStages(request.applicableStages());
		List<String> tags = request.tags() == null ? null : sanitizeTags(request.tags());
		entity.updateArticle(request.title(), request.content(), request.category(), stages, request.sourceReference(),
				request.sourceType(), tags, request.published(), actorId);
		this.articleRepository.save(entity);
		log.info("Updated knowledge article {}", entity.getId());
		return KnowledgeArticleResponse.from(entity);
	}

	private List<String> mapStages(List<ApplicableStage> stages) {
		if (stages == null || stages.isEmpty()) {
			return List.of();
		}
		return stages.stream().filter(Objects::nonNull).map(Enum::name).distinct().toList();
	}

	private List<String> sanitizeTags(List<String> tags) {
		if (tags == null || tags.isEmpty()) {
			return List.of();
		}
		return tags.stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty()).distinct().toList();
	}

	private String normalizeSlug(String raw) {
		String slug = raw.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
		if (slug.isEmpty()) {
			slug = "article-" + UuidV7Generator.generate().substring(0, 8);
		}
		return slug.length() > 500 ? slug.substring(0, 500) : slug;
	}

}
