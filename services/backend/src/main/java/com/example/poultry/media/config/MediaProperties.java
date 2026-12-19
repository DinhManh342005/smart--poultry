package com.example.poultry.media.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.media")
public record MediaProperties(@DefaultValue("local") @NotBlank String storageType, @NotBlank String storageDir,
		@Positive long maxFileSizeBytes, S3Properties s3, CleanupProperties cleanup) {

	public MediaProperties {
		if (s3 == null) {
			s3 = new S3Properties("", "us-west-004", "", "", "", true, 900, 900);
		}
		if (cleanup == null) {
			cleanup = new CleanupProperties(true, 60L, 300_000L, true);
		}
	}

	public boolean isS3Enabled() {
		return "s3".equalsIgnoreCase(this.storageType);
	}

	public record S3Properties(String endpoint, String region, String bucket, String accessKeyId,
			String secretAccessKey, boolean pathStyleAccess, long presignPutExpirySeconds,
			long presignGetExpirySeconds) {

		public long effectivePutExpirySeconds() {
			return this.presignPutExpirySeconds > 0 ? this.presignPutExpirySeconds : 900L;
		}

		public long effectiveGetExpirySeconds() {
			return this.presignGetExpirySeconds > 0 ? this.presignGetExpirySeconds : 900L;
		}

	}

	public record CleanupProperties(@DefaultValue("true") boolean enabled,
			@DefaultValue("60") long pendingExpiryMinutes, @DefaultValue("300000") long fixedDelayMs,
			@DefaultValue("true") boolean deleteOrphanObjects) {

		public long effectivePendingExpiryMinutes() {
			return this.pendingExpiryMinutes > 0 ? this.pendingExpiryMinutes : 60L;
		}

	}

}
