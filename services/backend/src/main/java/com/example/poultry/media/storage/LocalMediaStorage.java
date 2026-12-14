package com.example.poultry.media.storage;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.Optional;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.media.config.MediaProperties;
import com.example.poultry.media.domain.MediaStorageProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;

public class LocalMediaStorage implements MediaStorage {

	private static final Logger log = LoggerFactory.getLogger(LocalMediaStorage.class);

	private final MediaProperties properties;

	public LocalMediaStorage(MediaProperties properties) {
		this.properties = properties;
	}

	@Override
	public MediaStorageProvider provider() {
		return MediaStorageProvider.LOCAL;
	}

	@Override
	public void putObject(String objectKey, InputStream content, long contentLength, String contentType) {
		Path targetPath = resolveSafePath(objectKey);
		try {
			Files.createDirectories(targetPath.getParent());
			Files.copy(content, targetPath, StandardCopyOption.REPLACE_EXISTING);
		}
		catch (IOException ex) {
			log.error("Failed to store local media object {}", objectKey, ex);
			throw new BusinessException(ErrorCode.INTERNAL_ERROR, "Failed to store uploaded media");
		}
	}

	@Override
	public Optional<ObjectMetadata> headObject(String objectKey) {
		Path targetPath = resolveSafePath(objectKey);
		if (!Files.isRegularFile(targetPath)) {
			return Optional.empty();
		}
		try {
			long size = Files.size(targetPath);
			String mime = Files.probeContentType(targetPath);
			return Optional.of(new ObjectMetadata(size, mime));
		}
		catch (IOException ex) {
			log.warn("Failed to inspect local media object {}: {}", objectKey, ex.getMessage());
			return Optional.empty();
		}
	}

	@Override
	public Optional<Resource> loadAsResource(String objectKey) {
		Path targetPath = resolveSafePath(objectKey);
		if (!Files.isRegularFile(targetPath)) {
			return Optional.empty();
		}
		return Optional.of(new FileSystemResource(targetPath));
	}

	@Override
	public Optional<Path> resolveLocalPath(String objectKey) {
		return Optional.of(resolveSafePath(objectKey));
	}

	@Override
	public PresignedUpload presignPut(String objectKey, String contentType, Duration ttl) {
		throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
				"Direct presigned upload tickets require S3/Backblaze B2 storage mode (MEDIA_STORAGE_TYPE=s3)");
	}

	@Override
	public String presignGet(String objectKey, Duration ttl) {
		throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
				"Presigned GET URLs require S3/Backblaze B2 storage mode (MEDIA_STORAGE_TYPE=s3)");
	}

	@Override
	public void deleteObject(String objectKey) {
		Path targetPath = resolveSafePath(objectKey);
		try {
			Files.deleteIfExists(targetPath);
		}
		catch (IOException ex) {
			log.warn("Failed to delete local media object {}: {}", objectKey, ex.getMessage());
		}
	}

	private Path resolveSafePath(String storageKey) {
		Path root = Path.of(this.properties.storageDir()).toAbsolutePath().normalize();
		Path resolved = root.resolve(storageKey).normalize();
		if (!resolved.startsWith(root)) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Invalid storage key");
		}
		return resolved;
	}

}
