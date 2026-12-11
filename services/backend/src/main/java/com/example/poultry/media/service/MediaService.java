package com.example.poultry.media.service;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import javax.imageio.ImageIO;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.flock.service.FlockCatalogService;
import com.example.poultry.media.config.MediaProperties;
import com.example.poultry.media.domain.MediaFileEntity;
import com.example.poultry.media.domain.MediaSourceType;
import com.example.poultry.media.domain.MediaTypeKind;
import com.example.poultry.media.dto.response.MediaFileResponse;
import com.example.poultry.media.repository.MediaFileRepository;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class MediaService implements MediaCatalogService {

	private static final Logger log = LoggerFactory.getLogger(MediaService.class);

	private static final DateTimeFormatter MONTH_FOLDER = DateTimeFormatter.ofPattern("yyyy-MM");

	private static final Map<String, AllowedFormat> FORMATS_BY_EXTENSION = Map.ofEntries(
			Map.entry("jpg", new AllowedFormat("jpg", "image/jpeg", MediaTypeKind.IMAGE)),
			Map.entry("jpeg", new AllowedFormat("jpeg", "image/jpeg", MediaTypeKind.IMAGE)),
			Map.entry("png", new AllowedFormat("png", "image/png", MediaTypeKind.IMAGE)),
			Map.entry("webp", new AllowedFormat("webp", "image/webp", MediaTypeKind.IMAGE)),
			Map.entry("bmp", new AllowedFormat("bmp", "image/bmp", MediaTypeKind.IMAGE)),
			Map.entry("mp4", new AllowedFormat("mp4", "video/mp4", MediaTypeKind.VIDEO)),
			Map.entry("avi", new AllowedFormat("avi", "video/x-msvideo", MediaTypeKind.VIDEO)),
			Map.entry("mov", new AllowedFormat("mov", "video/quicktime", MediaTypeKind.VIDEO)),
			Map.entry("webm", new AllowedFormat("webm", "video/webm", MediaTypeKind.VIDEO)));

	private final MediaFileRepository mediaFileRepository;

	private final MediaProperties mediaProperties;

	private final HouseCatalogService houseCatalogService;

	private final FlockCatalogService flockCatalogService;

	public MediaService(MediaFileRepository mediaFileRepository, MediaProperties mediaProperties,
			HouseCatalogService houseCatalogService, FlockCatalogService flockCatalogService) {
		this.mediaFileRepository = mediaFileRepository;
		this.mediaProperties = mediaProperties;
		this.houseCatalogService = houseCatalogService;
		this.flockCatalogService = flockCatalogService;
	}

	@Transactional
	public MediaFileResponse uploadMedia(MultipartFile file, String houseId, String flockId, MediaSourceType sourceType,
			String sourceDataset, Instant capturedAt) {
		if (file == null || file.isEmpty()) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Uploaded file must not be empty");
		}
		if (file.getSize() > this.mediaProperties.maxFileSizeBytes()) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR,
					"File size exceeds maximum limit (" + this.mediaProperties.maxFileSizeBytes() + " bytes)");
		}

		String sanitizedOriginal = sanitizeOriginalFilename(file.getOriginalFilename());
		AllowedFormat format = resolveAndValidateFormat(sanitizedOriginal, file.getContentType());

		String normalizedHouseId = trimOrNull(houseId);
		if (normalizedHouseId != null) {
			this.houseCatalogService.requireHouseExists(normalizedHouseId);
		}
		String normalizedFlockId = trimOrNull(flockId);
		if (normalizedFlockId != null) {
			this.flockCatalogService.requireFlockExists(normalizedFlockId);
		}

		String mediaId = UuidV7Generator.generate();
		String folder = LocalDate.now(ZoneOffset.UTC).format(MONTH_FOLDER);
		String storageKey = folder + "/" + mediaId + "." + format.extension();

		Path targetPath = resolveSafeStoragePath(storageKey);
		try {
			Files.createDirectories(targetPath.getParent());
			try (InputStream in = file.getInputStream()) {
				Files.copy(in, targetPath, StandardCopyOption.REPLACE_EXISTING);
			}
		}
		catch (IOException ex) {
			log.error("Failed to store media file {}", storageKey, ex);
			throw new BusinessException(ErrorCode.INTERNAL_ERROR, "Failed to store uploaded media");
		}

		Integer width = null;
		Integer height = null;
		if (format.mediaType() == MediaTypeKind.IMAGE) {
			try {
				BufferedImage img = ImageIO.read(targetPath.toFile());
				if (img != null) {
					width = img.getWidth();
					height = img.getHeight();
				}
			}
			catch (IOException ignored) {
				// Codec-optional image dimensions; AI VisionService will populate
				// width/height
			}
		}

		String actorId = SecurityUtils.requireCurrentUser().userId();
		MediaFileEntity entity = new MediaFileEntity(mediaId, storageKey, sanitizedOriginal, format.mediaType(),
				file.getSize(), format.canonicalMime(), width, height, null, normalizedHouseId, normalizedFlockId,
				sourceType == null ? MediaSourceType.REAL_OBSERVATION : sourceType, trimOrNull(sourceDataset),
				capturedAt, actorId);
		this.mediaFileRepository.save(entity);
		log.info("Stored media {} (type={}, size={}, key={})", mediaId, format.mediaType(), file.getSize(), storageKey);
		return MediaFileResponse.from(entity);
	}

	@Transactional(readOnly = true)
	public PageResponse<MediaFileResponse> listMedia(String houseId, String flockId, MediaTypeKind mediaType,
			MediaSourceType sourceType, Pageable pageable) {
		Specification<MediaFileEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (houseId != null && !houseId.isBlank()) {
				predicates.add(cb.equal(root.get("houseId"), houseId.trim()));
			}
			if (flockId != null && !flockId.isBlank()) {
				predicates.add(cb.equal(root.get("flockId"), flockId.trim()));
			}
			if (mediaType != null) {
				predicates.add(cb.equal(root.get("mediaType"), mediaType));
			}
			if (sourceType != null) {
				predicates.add(cb.equal(root.get("sourceType"), sourceType));
			}
			return cb.and(predicates.toArray(new Predicate[0]));
		};
		return PageResponse.from(this.mediaFileRepository.findAll(spec, pageable).map(MediaFileResponse::from));
	}

	@Transactional(readOnly = true)
	public MediaFileResponse getMedia(String mediaId) {
		return MediaFileResponse.from(findMediaOrThrow(mediaId));
	}

	@Transactional(readOnly = true)
	public StoredMediaResource loadMediaContent(String mediaId) {
		MediaFileEntity entity = findMediaOrThrow(mediaId);
		Path filePath = resolveSafeStoragePath(entity.getStorageKey());
		if (!Files.isRegularFile(filePath)) {
			throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Stored media content not found");
		}
		return new StoredMediaResource(new FileSystemResource(filePath),
				entity.getMimeType() == null ? "application/octet-stream" : entity.getMimeType(),
				entity.getOriginalFilename() == null ? entity.getId() : entity.getOriginalFilename());
	}

	@Override
	@Transactional(readOnly = true)
	public MediaSummary getMediaSummary(String mediaId) {
		MediaFileEntity entity = findMediaOrThrow(mediaId);
		Path filePath = resolveSafeStoragePath(entity.getStorageKey());
		return new MediaSummary(entity.getId(), entity.getStorageKey(), filePath, entity.getMediaType(),
				entity.getHouseId(), entity.getFlockId(), entity.getSourceType());
	}

	@Override
	@Transactional
	public void updateMediaMetadata(String mediaId, Integer width, Integer height, BigDecimal durationSeconds) {
		this.mediaFileRepository.findById(mediaId).ifPresent(entity -> {
			entity.updateDimensions(width, height, durationSeconds);
			this.mediaFileRepository.save(entity);
		});
	}

	private MediaFileEntity findMediaOrThrow(String mediaId) {
		return this.mediaFileRepository.findById(mediaId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Media file not found"));
	}

	private Path resolveSafeStoragePath(String storageKey) {
		Path root = Path.of(this.mediaProperties.storageDir()).toAbsolutePath().normalize();
		Path resolved = root.resolve(storageKey).normalize();
		if (!resolved.startsWith(root)) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Invalid storage key");
		}
		return resolved;
	}

	private String sanitizeOriginalFilename(String rawName) {
		if (rawName == null || rawName.isBlank()) {
			return "upload";
		}
		String fileNameOnly = Path.of(rawName).getFileName().toString().replaceAll("[\\r\\n\\\\/]", "_");
		return fileNameOnly.length() > 255 ? fileNameOnly.substring(fileNameOnly.length() - 255) : fileNameOnly;
	}

	private AllowedFormat resolveAndValidateFormat(String filename, String contentType) {
		int dotIdx = filename.lastIndexOf('.');
		String ext = (dotIdx >= 0 && dotIdx < filename.length() - 1)
				? filename.substring(dotIdx + 1).toLowerCase(Locale.ROOT) : "";
		AllowedFormat format = FORMATS_BY_EXTENSION.get(ext);
		if (format == null) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR,
					"Unsupported media file extension. Allowed: jpg, jpeg, png, webp, bmp, mp4, avi, mov, webm");
		}
		if (contentType != null && !contentType.isBlank()) {
			String lowerMime = contentType.trim().toLowerCase(Locale.ROOT);
			boolean mimeAllowed = (format.mediaType() == MediaTypeKind.IMAGE && lowerMime.startsWith("image/"))
					|| (format.mediaType() == MediaTypeKind.VIDEO && lowerMime.startsWith("video/"))
					|| "application/octet-stream".equals(lowerMime);
			if (!mimeAllowed) {
				throw new BusinessException(ErrorCode.VALIDATION_ERROR,
						"Content-Type '" + contentType + "' does not match file extension ." + ext);
			}
		}
		return format;
	}

	private String trimOrNull(String value) {
		return (value == null || value.isBlank()) ? null : value.trim();
	}

	private record AllowedFormat(String extension, String canonicalMime, MediaTypeKind mediaType) {
	}

	public record StoredMediaResource(Resource resource, String mimeType, String filename) {
	}

}
