package com.example.poultry.media.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "media_files")
public class MediaFileEntity {

	@Id
	@Column(name = "id", length = 36, nullable = false, updatable = false)
	private String id;

	@Column(name = "storage_key", length = 500, nullable = false, updatable = false)
	private String storageKey;

	@Column(name = "original_filename", length = 255)
	private String originalFilename;

	@Enumerated(EnumType.STRING)
	@Column(name = "media_type", length = 20, nullable = false, updatable = false)
	private MediaTypeKind mediaType;

	@Column(name = "file_size", nullable = false)
	private long fileSize;

	@Enumerated(EnumType.STRING)
	@Column(name = "storage_provider", length = 20, nullable = false, updatable = false)
	private MediaStorageProvider storageProvider = MediaStorageProvider.LOCAL;

	@Enumerated(EnumType.STRING)
	@Column(name = "upload_status", length = 20, nullable = false)
	private MediaUploadStatus uploadStatus = MediaUploadStatus.READY;

	@Column(name = "mime_type", length = 100)
	private String mimeType;

	@Column(name = "width")
	private Integer width;

	@Column(name = "height")
	private Integer height;

	@Column(name = "duration_seconds", precision = 10, scale = 2)
	private BigDecimal durationSeconds;

	@Column(name = "house_id", length = 36)
	private String houseId;

	@Column(name = "flock_id", length = 36)
	private String flockId;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_type", length = 20, nullable = false, updatable = false)
	private MediaSourceType sourceType = MediaSourceType.REAL_OBSERVATION;

	@Column(name = "source_dataset", length = 255)
	private String sourceDataset;

	@Column(name = "captured_at")
	private Instant capturedAt;

	@Column(name = "uploaded_by", length = 36, updatable = false)
	private String uploadedBy;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected MediaFileEntity() {
	}

	public MediaFileEntity(String id, String storageKey, String originalFilename, MediaTypeKind mediaType,
			long fileSize, String mimeType, Integer width, Integer height, BigDecimal durationSeconds, String houseId,
			String flockId, MediaSourceType sourceType, String sourceDataset, Instant capturedAt, String uploadedBy) {
		this(id, storageKey, originalFilename, mediaType, fileSize, mimeType, width, height, durationSeconds, houseId,
				flockId, sourceType, sourceDataset, capturedAt, uploadedBy, MediaStorageProvider.LOCAL,
				MediaUploadStatus.READY);
	}

	public MediaFileEntity(String id, String storageKey, String originalFilename, MediaTypeKind mediaType,
			long fileSize, String mimeType, Integer width, Integer height, BigDecimal durationSeconds, String houseId,
			String flockId, MediaSourceType sourceType, String sourceDataset, Instant capturedAt, String uploadedBy,
			MediaStorageProvider storageProvider, MediaUploadStatus uploadStatus) {
		this.id = Objects.requireNonNull(id, "id must not be null");
		this.storageKey = Objects.requireNonNull(storageKey, "storageKey must not be null");
		this.originalFilename = originalFilename;
		this.mediaType = Objects.requireNonNull(mediaType, "mediaType must not be null");
		this.fileSize = fileSize;
		this.mimeType = mimeType;
		this.width = width;
		this.height = height;
		this.durationSeconds = durationSeconds;
		this.houseId = houseId;
		this.flockId = flockId;
		this.sourceType = sourceType == null ? MediaSourceType.REAL_OBSERVATION : sourceType;
		this.sourceDataset = sourceDataset;
		this.capturedAt = capturedAt;
		this.uploadedBy = uploadedBy;
		this.storageProvider = storageProvider == null ? MediaStorageProvider.LOCAL : storageProvider;
		this.uploadStatus = uploadStatus == null ? MediaUploadStatus.READY : uploadStatus;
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

	public void markReady(long verifiedFileSize, String verifiedMimeType) {
		if (verifiedFileSize >= 0) {
			this.fileSize = verifiedFileSize;
		}
		if (verifiedMimeType != null && !verifiedMimeType.isBlank()) {
			this.mimeType = verifiedMimeType;
		}
		this.uploadStatus = MediaUploadStatus.READY;
	}

	public void markFailed() {
		this.uploadStatus = MediaUploadStatus.FAILED;
	}

	public void updateDimensions(Integer newWidth, Integer newHeight, BigDecimal newDurationSeconds) {
		if (newWidth != null && newWidth > 0) {
			this.width = newWidth;
		}
		if (newHeight != null && newHeight > 0) {
			this.height = newHeight;
		}
		if (newDurationSeconds != null && newDurationSeconds.compareTo(BigDecimal.ZERO) >= 0) {
			this.durationSeconds = newDurationSeconds;
		}
	}

	public String getId() {
		return this.id;
	}

	public String getStorageKey() {
		return this.storageKey;
	}

	public String getOriginalFilename() {
		return this.originalFilename;
	}

	public MediaTypeKind getMediaType() {
		return this.mediaType;
	}

	public long getFileSize() {
		return this.fileSize;
	}

	public MediaStorageProvider getStorageProvider() {
		return this.storageProvider;
	}

	public MediaUploadStatus getUploadStatus() {
		return this.uploadStatus;
	}

	public String getMimeType() {
		return this.mimeType;
	}

	public Integer getWidth() {
		return this.width;
	}

	public Integer getHeight() {
		return this.height;
	}

	public BigDecimal getDurationSeconds() {
		return this.durationSeconds;
	}

	public String getHouseId() {
		return this.houseId;
	}

	public String getFlockId() {
		return this.flockId;
	}

	public MediaSourceType getSourceType() {
		return this.sourceType;
	}

	public String getSourceDataset() {
		return this.sourceDataset;
	}

	public Instant getCapturedAt() {
		return this.capturedAt;
	}

	public String getUploadedBy() {
		return this.uploadedBy;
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
		MediaFileEntity that = (MediaFileEntity) o;
		return Objects.equals(this.id, that.id);
	}

	@Override
	public int hashCode() {
		return Objects.hashCode(this.id);
	}

}
