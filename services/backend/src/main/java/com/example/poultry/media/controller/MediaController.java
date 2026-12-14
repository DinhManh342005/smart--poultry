package com.example.poultry.media.controller;

import java.net.URI;
import java.time.Instant;

import com.example.poultry.common.response.ApiResponse;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.media.domain.MediaSourceType;
import com.example.poultry.media.domain.MediaTypeKind;
import com.example.poultry.media.dto.request.CreateUploadTicketRequest;
import com.example.poultry.media.dto.response.MediaFileResponse;
import com.example.poultry.media.dto.response.UploadTicketResponse;
import com.example.poultry.media.service.MediaService;
import com.example.poultry.media.service.MediaService.StoredMediaResource;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@Validated
@RestController
@RequestMapping("/api/v1/media")
public class MediaController {

	private final MediaService mediaService;

	public MediaController(MediaService mediaService) {
		this.mediaService = mediaService;
	}

	@PostMapping("/upload-ticket")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<UploadTicketResponse> createUploadTicket(@Valid @RequestBody CreateUploadTicketRequest request) {
		return ApiResponse.ok(this.mediaService.createUploadTicket(request));
	}

	@PostMapping("/{mediaId}/complete")
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<MediaFileResponse> completeUpload(@PathVariable String mediaId) {
		return ApiResponse.ok(this.mediaService.completeUpload(mediaId));
	}

	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('ADMIN', 'FARM_MANAGER', 'STAFF')")
	public ApiResponse<MediaFileResponse> uploadMedia(@RequestPart("file") MultipartFile file,
			@RequestParam(required = false) String houseId, @RequestParam(required = false) String flockId,
			@RequestParam(required = false) MediaSourceType sourceType,
			@RequestParam(required = false) String sourceDataset, @RequestParam(required = false) Instant capturedAt) {
		return ApiResponse
			.ok(this.mediaService.uploadMedia(file, houseId, flockId, sourceType, sourceDataset, capturedAt));
	}

	@GetMapping
	public ApiResponse<PageResponse<MediaFileResponse>> listMedia(@RequestParam(required = false) String houseId,
			@RequestParam(required = false) String flockId, @RequestParam(required = false) MediaTypeKind mediaType,
			@RequestParam(required = false) MediaSourceType sourceType,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
		return ApiResponse.ok(this.mediaService.listMedia(houseId, flockId, mediaType, sourceType, pageable));
	}

	@GetMapping("/{mediaId}")
	public ApiResponse<MediaFileResponse> getMedia(@PathVariable String mediaId) {
		return ApiResponse.ok(this.mediaService.getMedia(mediaId));
	}

	@GetMapping("/{mediaId}/content")
	public ResponseEntity<Resource> downloadMediaContent(@PathVariable String mediaId) {
		StoredMediaResource stored = this.mediaService.loadMediaContent(mediaId);
		if (stored.redirectUrl() != null) {
			return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(stored.redirectUrl())).build();
		}
		return ResponseEntity.ok()
			.contentType(MediaType.parseMediaType(stored.mimeType()))
			.header(HttpHeaders.CONTENT_DISPOSITION,
					ContentDisposition.inline().filename(stored.filename()).build().toString())
			.body(stored.resource());
	}

}
