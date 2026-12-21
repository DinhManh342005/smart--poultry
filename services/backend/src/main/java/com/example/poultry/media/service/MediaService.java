package com.example.poultry.media.service;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import javax.imageio.ImageIO;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.flock.service.FlockCatalogService;
import com.example.poultry.flock.service.FlockCatalogService.FlockSummary;
import com.example.poultry.media.config.MediaProperties;
import com.example.poultry.media.domain.MediaFileEntity;
import com.example.poultry.media.domain.MediaSourceType;
import com.example.poultry.media.domain.MediaStorageProvider;
import com.example.poultry.media.domain.MediaTypeKind;
import com.example.poultry.media.domain.MediaUploadStatus;
import com.example.poultry.media.dto.request.CreateUploadTicketRequest;
import com.example.poultry.media.dto.response.MediaFileResponse;
import com.example.poultry.media.dto.response.UploadTicketResponse;
import com.example.poultry.media.repository.MediaFileRepository;
import com.example.poultry.media.storage.MediaStorage;
import com.example.poultry.media.storage.MediaStorage.ObjectMetadata;
import com.example.poultry.media.storage.MediaStorage.PresignedUpload;
import com.example.poultry.simulation.service.SimulationClockService;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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

	private final MediaStorage mediaStorage;

	private final HouseCatalogService houseCatalogService;

	private final FlockCatalogService flockCatalogService;

	private final HouseAccessService houseAccessService;

	private final SimulationClockService simulationClockService;

	public MediaService(MediaFileRepository mediaFileRepository, MediaProperties mediaProperties,
			MediaStorage mediaStorage, HouseCatalogService houseCatalogService, FlockCatalogService flockCatalogService,
			HouseAccessService houseAccessService, SimulationClockService simulationClockService) {
		this.mediaFileRepository = mediaFileRepository;
		this.mediaProperties = mediaProperties;
		this.mediaStorage = mediaStorage;
		this.houseCatalogService = houseCatalogService;
		this.flockCatalogService = flockCatalogService;
		this.houseAccessService = houseAccessService;
		this.simulationClockService = simulationClockService;
	}

	@Transactional
	public UploadTicketResponse createUploadTicket(CreateUploadTicketRequest request) {
		if (request.fileSize() > this.mediaProperties.maxFileSizeBytes()) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR,
					"File size exceeds maximum limit (" + this.mediaProperties.maxFileSizeBytes() + " bytes)");
		}

		String sanitizedOriginal = sanitizeOriginalFilename(request.originalFilename());
		AllowedFormat format = resolveAndValidateFormat(sanitizedOriginal, request.contentType());

		String normalizedHouseId = validateHouseId(request.houseId());
		String normalizedFlockId = validateFlockId(request.flockId());

		String mediaId = UuidV7Generator.generate();
		String objectKey = "media/" + mediaId + "/original." + format.extension();

		Duration putTtl = Duration.ofSeconds(this.mediaProperties.s3().effectivePutExpirySeconds());
		PresignedUpload presigned = this.mediaStorage.presignPut(objectKey, format.canonicalMime(), putTtl);

		String actorId = SecurityUtils.requireCurrentUser().userId();
		MediaSourceType effectiveSource = resolveMediaSourceType(request.sourceType());
		MediaFileEntity entity = new MediaFileEntity(mediaId, objectKey, sanitizedOriginal, format.mediaType(),
				request.fileSize(), format.canonicalMime(), null, null, null, normalizedHouseId, normalizedFlockId,
				effectiveSource, trimOrNull(request.sourceDataset()), request.capturedAt(), actorId,
				this.mediaStorage.provider(), MediaUploadStatus.PENDING);
		this.mediaFileRepository.save(entity);

		log.info("Issued upload ticket for media {} (provider={}, key={})", mediaId, this.mediaStorage.provider(),
				objectKey);
		return new UploadTicketResponse(mediaId, objectKey, presigned.url(), presigned.requiredHeaders(),
				presigned.expiresAt(), MediaUploadStatus.PENDING);
	}

	@Transactional
	public MediaFileResponse completeUpload(String mediaId) {
		MediaFileEntity entity = findMediaOrThrow(mediaId);
		this.houseAccessService.requireOwnedOrAssignedHouseAccess(entity.getHouseId(), entity.getUploadedBy());
		if (entity.getUploadStatus() == MediaUploadStatus.READY) {
			return MediaFileResponse.from(entity);
		}
		if (entity.getUploadStatus() == MediaUploadStatus.FAILED) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION,
					"Media upload has expired or failed; please request a new upload ticket");
		}

		ObjectMetadata metadata = this.mediaStorage.headObject(entity.getStorageKey())
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
					"Uploaded media object not found in storage"));

		if (metadata.contentLength() == 0) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Uploaded media object must not be empty");
		}
		if (metadata.contentLength() > this.mediaProperties.maxFileSizeBytes()) {
			this.mediaStorage.deleteObject(entity.getStorageKey());
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Uploaded media object exceeds maximum limit ("
					+ this.mediaProperties.maxFileSizeBytes() + " bytes)");
		}

		long verifiedSize = metadata.contentLength() > 0 ? metadata.contentLength() : entity.getFileSize();
		String verifiedMime = (metadata.contentType() != null && !metadata.contentType().isBlank())
				? metadata.contentType() : entity.getMimeType();
		entity.markReady(verifiedSize, verifiedMime);
		this.mediaFileRepository.save(entity);

		log.info("Completed media upload {} (size={}, provider={})", mediaId, verifiedSize,
				entity.getStorageProvider());
		return MediaFileResponse.from(entity);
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

		String normalizedHouseId = validateHouseId(houseId);
		String normalizedFlockId = validateFlockId(flockId);

		String mediaId = UuidV7Generator.generate();
		MediaStorageProvider provider = this.mediaStorage.provider();
		String storageKey = (provider == MediaStorageProvider.S3)
				? "media/" + mediaId + "/original." + format.extension()
				: LocalDate.now(ZoneOffset.UTC).format(MONTH_FOLDER) + "/" + mediaId + "." + format.extension();

		try (InputStream in = file.getInputStream()) {
			this.mediaStorage.putObject(storageKey, in, file.getSize(), format.canonicalMime());
		}
		catch (IOException ex) {
			log.error("Failed to read uploaded multipart stream for {}", storageKey, ex);
			throw new BusinessException(ErrorCode.INTERNAL_ERROR, "Failed to store uploaded media");
		}

		Integer width = null;
		Integer height = null;
		if (format.mediaType() == MediaTypeKind.IMAGE) {
			Path localPath = this.mediaStorage.resolveLocalPath(storageKey).orElse(null);
			if (localPath != null) {
				try {
					BufferedImage img = ImageIO.read(localPath.toFile());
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
		}

		String actorId = SecurityUtils.requireCurrentUser().userId();
		MediaSourceType effectiveSource = resolveMediaSourceType(sourceType);
		MediaFileEntity entity = new MediaFileEntity(mediaId, storageKey, sanitizedOriginal, format.mediaType(),
				file.getSize(), format.canonicalMime(), width, height, null, normalizedHouseId, normalizedFlockId,
				effectiveSource, trimOrNull(sourceDataset), capturedAt, actorId, provider, MediaUploadStatus.READY);
		this.mediaFileRepository.save(entity);
		log.info("Stored media {} (provider={}, type={}, size={}, key={})", mediaId, provider, format.mediaType(),
				file.getSize(), storageKey);
		return MediaFileResponse.from(entity);
	}

	@Transactional(readOnly = true)
	public PageResponse<MediaFileResponse> listMedia(String houseId, String flockId, MediaTypeKind mediaType,
			MediaSourceType sourceType, Pageable pageable) {
		if (houseId != null && !houseId.isBlank()) {
			this.houseAccessService.requireHouseAccess(houseId.trim());
		}
		if (flockId != null && !flockId.isBlank()) {
			FlockSummary flock = this.flockCatalogService.getFlockSummary(flockId.trim());
			this.houseAccessService.requireHouseAccess(flock.houseId());
		}
		final boolean scopedUser = this.houseAccessService.isHouseScopedUser();
		final Set<String> scopedHouseIds = scopedUser ? this.houseAccessService.getAssignedHouseIds() : null;
		final String currentUserId = scopedUser ? SecurityUtils.requireCurrentUser().userId() : null;

		Specification<MediaFileEntity> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (scopedUser && (houseId == null || houseId.isBlank()) && (flockId == null || flockId.isBlank())) {
				Predicate ownedUnassigned = cb.and(cb.isNull(root.get("houseId")),
						cb.equal(root.get("uploadedBy"), currentUserId));
				if (scopedHouseIds.isEmpty()) {
					predicates.add(ownedUnassigned);
				}
				else {
					predicates.add(cb.or(root.get("houseId").in(scopedHouseIds), ownedUnassigned));
				}
			}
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
		MediaFileEntity entity = findMediaOrThrow(mediaId);
		this.houseAccessService.requireOwnedOrAssignedHouseAccess(entity.getHouseId(), entity.getUploadedBy());
		return MediaFileResponse.from(entity);
	}

	@Transactional(readOnly = true)
	public StoredMediaResource loadMediaContent(String mediaId) {
		MediaFileEntity entity = findMediaOrThrow(mediaId);
		this.houseAccessService.requireOwnedOrAssignedHouseAccess(entity.getHouseId(), entity.getUploadedBy());
		if (entity.getUploadStatus() != MediaUploadStatus.READY) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "Media upload is not completed yet");
		}
		if (entity.getStorageProvider() == MediaStorageProvider.S3) {
			Duration getTtl = Duration.ofSeconds(this.mediaProperties.s3().effectiveGetExpirySeconds());
			String redirectUrl = this.mediaStorage.presignGet(entity.getStorageKey(), getTtl);
			return new StoredMediaResource(null, redirectUrl,
					entity.getMimeType() == null ? "application/octet-stream" : entity.getMimeType(),
					entity.getOriginalFilename() == null ? entity.getId() : entity.getOriginalFilename());
		}
		Resource resource = this.mediaStorage.loadAsResource(entity.getStorageKey())
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Stored media content not found"));
		return new StoredMediaResource(resource, null,
				entity.getMimeType() == null ? "application/octet-stream" : entity.getMimeType(),
				entity.getOriginalFilename() == null ? entity.getId() : entity.getOriginalFilename());
	}

	@Override
	@Transactional(readOnly = true)
	public MediaSummary getMediaSummary(String mediaId) {
		MediaFileEntity entity = findMediaOrThrow(mediaId);
		Path localPath = this.mediaStorage.resolveLocalPath(entity.getStorageKey()).orElse(null);
		return new MediaSummary(entity.getId(), entity.getStorageKey(), localPath, entity.getMediaType(),
				entity.getStorageProvider(), entity.getUploadStatus(), entity.getHouseId(), entity.getFlockId(),
				entity.getSourceType(), entity.getUploadedBy());
	}

	@Override
	@Transactional(readOnly = true)
	public String generatePresignedGetUrl(String mediaId) {
		MediaFileEntity entity = findMediaOrThrow(mediaId);
		if (entity.getUploadStatus() != MediaUploadStatus.READY) {
			throw new BusinessException(ErrorCode.BUSINESS_RULE_VIOLATION, "Media upload is not completed yet");
		}
		Duration getTtl = Duration.ofSeconds(this.mediaProperties.s3().effectiveGetExpirySeconds());
		return this.mediaStorage.presignGet(entity.getStorageKey(), getTtl);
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

	private String validateHouseId(String houseId) {
		String normalized = trimOrNull(houseId);
		if (normalized != null) {
			this.houseAccessService.requireHouseAccess(normalized);
			this.houseCatalogService.requireHouseExists(normalized);
		}
		return normalized;
	}

	private String validateFlockId(String flockId) {
		String normalized = trimOrNull(flockId);
		if (normalized != null) {
			FlockSummary flock = this.flockCatalogService.getFlockSummary(normalized);
			this.houseAccessService.requireHouseAccess(flock.houseId());
		}
		return normalized;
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

	private MediaSourceType resolveMediaSourceType(MediaSourceType requested) {
		if (this.simulationClockService.isSimulated() && requested != MediaSourceType.PUBLIC_DATASET) {
			return MediaSourceType.SIMULATED;
		}
		return requested == null ? MediaSourceType.REAL_OBSERVATION : requested;
	}

	private String trimOrNull(String value) {
		return (value == null || value.isBlank()) ? null : value.trim();
	}

	private record AllowedFormat(String extension, String canonicalMime, MediaTypeKind mediaType) {
	}

	public record StoredMediaResource(Resource resource, String redirectUrl, String mimeType, String filename) {
	}

}
