package com.example.poultry.media.storage;

import java.io.InputStream;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;

import com.example.poultry.media.domain.MediaStorageProvider;
import org.springframework.core.io.Resource;

public interface MediaStorage {

	MediaStorageProvider provider();

	void putObject(String objectKey, InputStream content, long contentLength, String contentType);

	Optional<ObjectMetadata> headObject(String objectKey);

	Optional<Resource> loadAsResource(String objectKey);

	Optional<Path> resolveLocalPath(String objectKey);

	PresignedUpload presignPut(String objectKey, String contentType, Duration ttl);

	String presignGet(String objectKey, Duration ttl);

	void deleteObject(String objectKey);

	record ObjectMetadata(long contentLength, String contentType) {
	}

	record PresignedUpload(String url, Map<String, String> requiredHeaders, Instant expiresAt) {
	}

}
