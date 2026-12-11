package com.example.poultry.audit.domain;

import java.time.Instant;
import java.util.Map;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "audit_logs")
public class AuditLogEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "actor_id", length = 36, updatable = false)
	private String actorId;

	@Enumerated(EnumType.STRING)
	@Column(name = "actor_type", length = 20, nullable = false, updatable = false)
	private AuditActorType actorType;

	@Column(name = "action", length = 100, nullable = false, updatable = false)
	private String action;

	@Column(name = "resource_type", length = 100, nullable = false, updatable = false)
	private String resourceType;

	@Column(name = "resource_id", length = 36, updatable = false)
	private String resourceId;

	@Column(name = "correlation_id", length = 36, updatable = false)
	private String correlationId;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "before_state", columnDefinition = "json", updatable = false)
	private Map<String, Object> beforeState;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "after_state", columnDefinition = "json", updatable = false)
	private Map<String, Object> afterState;

	@Enumerated(EnumType.STRING)
	@Column(name = "outcome", length = 20, nullable = false, updatable = false)
	private AuditOutcome outcome;

	@Column(name = "error_message", columnDefinition = "text", updatable = false)
	private String errorMessage;

	@Column(name = "ip_address", length = 45, updatable = false)
	private String ipAddress;

	@Column(name = "user_agent", columnDefinition = "text", updatable = false)
	private String userAgent;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected AuditLogEntity() {
	}

	public AuditLogEntity(String id, String actorId, AuditActorType actorType, String action, String resourceType,
			String resourceId, String correlationId, Map<String, Object> beforeState, Map<String, Object> afterState,
			AuditOutcome outcome, String errorMessage, String ipAddress, String userAgent) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.actorId = actorId;
		this.actorType = Objects.requireNonNull(actorType, "actorType must not be null");
		this.action = Objects.requireNonNull(action, "action must not be null");
		this.resourceType = Objects.requireNonNull(resourceType, "resourceType must not be null");
		this.resourceId = resourceId;
		this.correlationId = correlationId;
		this.beforeState = beforeState;
		this.afterState = afterState;
		this.outcome = Objects.requireNonNull(outcome, "outcome must not be null");
		this.errorMessage = errorMessage;
		this.ipAddress = ipAddress;
		this.userAgent = userAgent;
	}

	@PrePersist
	void onCreate() {
		if (this.createdAt == null) {
			this.createdAt = Instant.now();
		}
	}

	public String getId() {
		return this.id;
	}

	public String getActorId() {
		return this.actorId;
	}

	public AuditActorType getActorType() {
		return this.actorType;
	}

	public String getAction() {
		return this.action;
	}

	public String getResourceType() {
		return this.resourceType;
	}

	public String getResourceId() {
		return this.resourceId;
	}

	public String getCorrelationId() {
		return this.correlationId;
	}

	public Map<String, Object> getBeforeState() {
		return this.beforeState;
	}

	public Map<String, Object> getAfterState() {
		return this.afterState;
	}

	public AuditOutcome getOutcome() {
		return this.outcome;
	}

	public String getErrorMessage() {
		return this.errorMessage;
	}

	public String getIpAddress() {
		return this.ipAddress;
	}

	public String getUserAgent() {
		return this.userAgent;
	}

	public Instant getCreatedAt() {
		return this.createdAt;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		AuditLogEntity that = (AuditLogEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
