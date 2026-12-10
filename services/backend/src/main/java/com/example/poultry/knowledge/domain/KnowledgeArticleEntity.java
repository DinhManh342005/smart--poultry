package com.example.poultry.knowledge.domain;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "knowledge_articles")
public class KnowledgeArticleEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "title", length = 500, nullable = false)
	private String title;

	@Column(name = "slug", length = 500, nullable = false, unique = true)
	private String slug;

	@Column(name = "content", columnDefinition = "text", nullable = false)
	private String content;

	@Enumerated(EnumType.STRING)
	@Column(name = "category", length = 50, nullable = false)
	private KnowledgeCategory category;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "applicable_stages", columnDefinition = "json")
	private List<String> applicableStages;

	@Column(name = "source_reference", length = 500)
	private String sourceReference;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false)
	private KnowledgeSourceType sourceType;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "tags", columnDefinition = "json")
	private List<String> tags;

	@Column(name = "is_published", nullable = false)
	private boolean published = false;

	@Column(name = "published_at")
	private Instant publishedAt;

	@Column(name = "last_reviewed_at")
	private Instant lastReviewedAt;

	@Column(name = "reviewed_by", length = 36)
	private String reviewedBy;

	@Column(name = "created_by", length = 36, updatable = false)
	private String createdBy;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected KnowledgeArticleEntity() {
	}

	public KnowledgeArticleEntity(String id, String title, String slug, String content, KnowledgeCategory category,
			List<String> applicableStages, String sourceReference, KnowledgeSourceType sourceType, List<String> tags,
			boolean published, String createdBy) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.title = Objects.requireNonNull(title, "title must not be null");
		this.slug = Objects.requireNonNull(slug, "slug must not be null");
		this.content = Objects.requireNonNull(content, "content must not be null");
		this.category = Objects.requireNonNull(category, "category must not be null");
		this.applicableStages = applicableStages == null ? List.of() : List.copyOf(applicableStages);
		this.sourceReference = sourceReference;
		this.sourceType = Objects.requireNonNull(sourceType, "sourceType must not be null");
		this.tags = tags == null ? List.of() : List.copyOf(tags);
		this.published = published;
		Instant now = Instant.now();
		if (published) {
			this.publishedAt = now;
			this.lastReviewedAt = now;
			this.reviewedBy = createdBy;
		}
		this.createdBy = createdBy;
	}

	@PrePersist
	void onCreate() {
		Instant now = Instant.now();
		if (this.createdAt == null) {
			this.createdAt = now;
		}
		this.updatedAt = now;
	}

	@PreUpdate
	void onUpdate() {
		this.updatedAt = Instant.now();
	}

	public void updateArticle(String title, String content, KnowledgeCategory category, List<String> applicableStages,
			String sourceReference, KnowledgeSourceType sourceType, List<String> tags, Boolean publishFlag,
			String actorId) {
		if (title != null && !title.isBlank()) {
			this.title = title.trim();
		}
		if (content != null && !content.isBlank()) {
			this.content = content;
		}
		if (category != null) {
			this.category = category;
		}
		if (applicableStages != null) {
			this.applicableStages = List.copyOf(applicableStages);
		}
		if (sourceReference != null && !sourceReference.isBlank()) {
			this.sourceReference = sourceReference.trim();
		}
		if (sourceType != null) {
			this.sourceType = sourceType;
		}
		if (tags != null) {
			this.tags = List.copyOf(tags);
		}
		if (publishFlag != null) {
			if (publishFlag && !this.published) {
				this.publishedAt = Instant.now();
			}
			this.published = publishFlag;
		}
		this.lastReviewedAt = Instant.now();
		this.reviewedBy = actorId;
	}

	public String getId() {
		return this.id;
	}

	public String getTitle() {
		return this.title;
	}

	public String getSlug() {
		return this.slug;
	}

	public String getContent() {
		return this.content;
	}

	public KnowledgeCategory getCategory() {
		return this.category;
	}

	public List<String> getApplicableStages() {
		return this.applicableStages;
	}

	public String getSourceReference() {
		return this.sourceReference;
	}

	public KnowledgeSourceType getSourceType() {
		return this.sourceType;
	}

	public List<String> getTags() {
		return this.tags;
	}

	public boolean isPublished() {
		return this.published;
	}

	public Instant getPublishedAt() {
		return this.publishedAt;
	}

	public Instant getLastReviewedAt() {
		return this.lastReviewedAt;
	}

	public String getReviewedBy() {
		return this.reviewedBy;
	}

	public String getCreatedBy() {
		return this.createdBy;
	}

	public Instant getCreatedAt() {
		return this.createdAt;
	}

	public Instant getUpdatedAt() {
		return this.updatedAt;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		KnowledgeArticleEntity that = (KnowledgeArticleEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
