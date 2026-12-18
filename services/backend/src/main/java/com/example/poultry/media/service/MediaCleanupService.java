package com.example.poultry.media.service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import com.example.poultry.media.config.MediaProperties;
import com.example.poultry.media.domain.MediaFileEntity;
import com.example.poultry.media.domain.MediaUploadStatus;
import com.example.poultry.media.repository.MediaFileRepository;
import com.example.poultry.media.storage.MediaStorage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MediaCleanupService {

	private static final Logger log = LoggerFactory.getLogger(MediaCleanupService.class);

	private final MediaFileRepository mediaFileRepository;

	private final MediaProperties mediaProperties;

	private final MediaStorage mediaStorage;

	public MediaCleanupService(MediaFileRepository mediaFileRepository, MediaProperties mediaProperties,
			MediaStorage mediaStorage) {
		this.mediaFileRepository = mediaFileRepository;
		this.mediaProperties = mediaProperties;
		this.mediaStorage = mediaStorage;
	}

	@Scheduled(fixedDelayString = "${app.media.cleanup.fixed-delay-ms:300000}")
	public void runScheduledCleanup() {
		if (!this.mediaProperties.cleanup().enabled()) {
			return;
		}
		cleanupExpiredPendingUploads(Instant.now());
	}

	@Transactional
	public int cleanupExpiredPendingUploads(Instant referenceTime) {
		Instant effectiveNow = referenceTime == null ? Instant.now() : referenceTime;
		long expiryMinutes = this.mediaProperties.cleanup().effectivePendingExpiryMinutes();
		Instant cutoff = effectiveNow.minus(Duration.ofMinutes(expiryMinutes));

		List<MediaFileEntity> expired = this.mediaFileRepository
			.findByUploadStatusAndCreatedAtBefore(MediaUploadStatus.PENDING, cutoff);
		if (expired.isEmpty()) {
			return 0;
		}

		boolean deleteOrphans = this.mediaProperties.cleanup().deleteOrphanObjects();
		for (MediaFileEntity entity : expired) {
			if (deleteOrphans) {
				try {
					this.mediaStorage.deleteObject(entity.getStorageKey());
				}
				catch (RuntimeException ex) {
					log.warn("Best-effort orphan cleanup failed for media {} (key={}): {}", entity.getId(),
							entity.getStorageKey(), ex.getMessage());
				}
			}
			entity.markFailed();
		}
		this.mediaFileRepository.saveAll(expired);
		log.info("Marked {} expired PENDING media upload(s) as FAILED (cutoff={}, expiryMinutes={})", expired.size(),
				cutoff, expiryMinutes);
		return expired.size();
	}

}
