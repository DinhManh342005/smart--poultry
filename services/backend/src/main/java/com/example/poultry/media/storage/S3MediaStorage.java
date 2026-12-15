package com.example.poultry.media.storage;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.media.config.MediaProperties.S3Properties;
import com.example.poultry.media.domain.MediaStorageProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;

/**
 * Lightweight S3-compatible object storage client (Backblaze B2, Cloudflare R2, MinIO,
 * AWS S3) implemented with Java 21 HttpClient and AWS Signature Version 4.
 */
public class S3MediaStorage implements MediaStorage {

	private static final Logger log = LoggerFactory.getLogger(S3MediaStorage.class);

	private static final String EMPTY_PAYLOAD_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

	private static final String UNSIGNED_PAYLOAD = "UNSIGNED-PAYLOAD";

	private static final String ALGORITHM = "AWS4-HMAC-SHA256";

	private static final DateTimeFormatter AMZ_DATE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'")
		.withZone(ZoneOffset.UTC);

	private static final DateTimeFormatter DATE_STAMP_FORMAT = DateTimeFormatter.ofPattern("yyyyMMdd")
		.withZone(ZoneOffset.UTC);

	private final S3Properties s3;

	private final URI baseEndpoint;

	private final HttpClient httpClient;

	public S3MediaStorage(S3Properties s3) {
		this.s3 = s3;
		if (isBlank(s3.endpoint()) || isBlank(s3.bucket()) || isBlank(s3.accessKeyId())
				|| isBlank(s3.secretAccessKey())) {
			throw new IllegalStateException(
					"S3 storage mode requires S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY");
		}
		String normalized = s3.endpoint().trim();
		if (normalized.endsWith("/")) {
			normalized = normalized.substring(0, normalized.length() - 1);
		}
		this.baseEndpoint = URI.create(normalized);
		this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
	}

	@Override
	public MediaStorageProvider provider() {
		return MediaStorageProvider.S3;
	}

	@Override
	public void putObject(String objectKey, InputStream content, long contentLength, String contentType) {
		try {
			byte[] bytes = content.readAllBytes();
			String payloadHash = sha256Hex(bytes);
			String effectiveContentType = isBlank(contentType) ? "application/octet-stream" : contentType.trim();

			ResolvedTarget target = resolveTarget(objectKey);
			Instant now = Instant.now();
			Map<String, String> headers = new TreeMap<>();
			headers.put("content-type", effectiveContentType);
			headers.put("host", target.hostHeader());
			headers.put("x-amz-content-sha256", payloadHash);
			headers.put("x-amz-date", AMZ_DATE_FORMAT.format(now));

			String authorization = buildAuthorizationHeader("PUT", target.canonicalUri(), "", headers, payloadHash,
					now);
			HttpRequest request = HttpRequest.newBuilder(target.uri())
				.timeout(Duration.ofSeconds(60))
				.header("Content-Type", effectiveContentType)
				.header("x-amz-content-sha256", payloadHash)
				.header("x-amz-date", headers.get("x-amz-date"))
				.header("Authorization", authorization)
				.PUT(HttpRequest.BodyPublishers.ofByteArray(bytes))
				.build();

			HttpResponse<String> response = this.httpClient.send(request, HttpResponse.BodyHandlers.ofString());
			if (response.statusCode() < 200 || response.statusCode() >= 300) {
				log.error("S3 PUT {} failed with status {}: {}", objectKey, response.statusCode(), response.body());
				throw new BusinessException(ErrorCode.INTERNAL_ERROR, "Failed to upload media object to cloud storage");
			}
		}
		catch (BusinessException ex) {
			throw ex;
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw new BusinessException(ErrorCode.INTERNAL_ERROR, "Interrupted while uploading media object");
		}
		catch (IOException ex) {
			log.error("S3 PUT {} I/O failure: {}", objectKey, ex.getMessage());
			throw new BusinessException(ErrorCode.INTERNAL_ERROR, "Cloud storage is unavailable during media upload");
		}
	}

	@Override
	public Optional<ObjectMetadata> headObject(String objectKey) {
		try {
			ResolvedTarget target = resolveTarget(objectKey);
			Instant now = Instant.now();
			Map<String, String> headers = new TreeMap<>();
			headers.put("host", target.hostHeader());
			headers.put("x-amz-content-sha256", EMPTY_PAYLOAD_SHA256);
			headers.put("x-amz-date", AMZ_DATE_FORMAT.format(now));

			String authorization = buildAuthorizationHeader("HEAD", target.canonicalUri(), "", headers,
					EMPTY_PAYLOAD_SHA256, now);
			HttpRequest request = HttpRequest.newBuilder(target.uri())
				.timeout(Duration.ofSeconds(15))
				.header("x-amz-content-sha256", EMPTY_PAYLOAD_SHA256)
				.header("x-amz-date", headers.get("x-amz-date"))
				.header("Authorization", authorization)
				.method("HEAD", HttpRequest.BodyPublishers.noBody())
				.build();

			HttpResponse<Void> response = this.httpClient.send(request, HttpResponse.BodyHandlers.discarding());
			if (response.statusCode() == 404) {
				return Optional.empty();
			}
			if (response.statusCode() < 200 || response.statusCode() >= 300) {
				log.warn("S3 HEAD {} failed with status {}", objectKey, response.statusCode());
				throw new BusinessException(ErrorCode.INTERNAL_ERROR,
						"Cloud storage returned status " + response.statusCode() + " while verifying media");
			}

			long contentLength = response.headers().firstValueAsLong("content-length").orElse(-1L);
			String contentType = response.headers().firstValue("content-type").orElse(null);
			return Optional.of(new ObjectMetadata(contentLength, contentType));
		}
		catch (BusinessException ex) {
			throw ex;
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw new BusinessException(ErrorCode.INTERNAL_ERROR, "Interrupted while verifying media object");
		}
		catch (IOException ex) {
			log.warn("S3 HEAD {} I/O failure: {}", objectKey, ex.getMessage());
			throw new BusinessException(ErrorCode.INTERNAL_ERROR,
					"Cloud storage is unavailable while verifying media object");
		}
	}

	@Override
	public Optional<Resource> loadAsResource(String objectKey) {
		return Optional.empty();
	}

	@Override
	public Optional<Path> resolveLocalPath(String objectKey) {
		return Optional.empty();
	}

	@Override
	public PresignedUpload presignPut(String objectKey, String contentType, Duration ttl) {
		String effectiveContentType = isBlank(contentType) ? "application/octet-stream" : contentType.trim();
		Instant now = Instant.now();
		long expiresSeconds = Math.max(60L, Math.min(ttl.toSeconds(), 604800L));
		Instant expiresAt = now.plusSeconds(expiresSeconds);

		ResolvedTarget target = resolveTarget(objectKey);
		Map<String, String> signedHeaders = new TreeMap<>();
		signedHeaders.put("content-type", effectiveContentType);
		signedHeaders.put("host", target.hostHeader());

		String signedUrl = buildPresignedUrl("PUT", target, signedHeaders, now, expiresSeconds);
		Map<String, String> requiredHeaders = new LinkedHashMap<>();
		requiredHeaders.put("Content-Type", effectiveContentType);
		return new PresignedUpload(signedUrl, requiredHeaders, expiresAt);
	}

	@Override
	public String presignGet(String objectKey, Duration ttl) {
		Instant now = Instant.now();
		long expiresSeconds = Math.max(60L, Math.min(ttl.toSeconds(), 604800L));

		ResolvedTarget target = resolveTarget(objectKey);
		Map<String, String> signedHeaders = new TreeMap<>();
		signedHeaders.put("host", target.hostHeader());

		return buildPresignedUrl("GET", target, signedHeaders, now, expiresSeconds);
	}

	@Override
	public void deleteObject(String objectKey) {
		try {
			ResolvedTarget target = resolveTarget(objectKey);
			Instant now = Instant.now();
			Map<String, String> headers = new TreeMap<>();
			headers.put("host", target.hostHeader());
			headers.put("x-amz-content-sha256", EMPTY_PAYLOAD_SHA256);
			headers.put("x-amz-date", AMZ_DATE_FORMAT.format(now));

			String authorization = buildAuthorizationHeader("DELETE", target.canonicalUri(), "", headers,
					EMPTY_PAYLOAD_SHA256, now);
			HttpRequest request = HttpRequest.newBuilder(target.uri())
				.timeout(Duration.ofSeconds(15))
				.header("x-amz-content-sha256", EMPTY_PAYLOAD_SHA256)
				.header("x-amz-date", headers.get("x-amz-date"))
				.header("Authorization", authorization)
				.DELETE()
				.build();

			HttpResponse<Void> response = this.httpClient.send(request, HttpResponse.BodyHandlers.discarding());
			if (response.statusCode() >= 400 && response.statusCode() != 404) {
				log.warn("S3 DELETE {} returned status {}", objectKey, response.statusCode());
			}
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			log.warn("Interrupted while deleting S3 object {}", objectKey);
		}
		catch (IOException ex) {
			log.warn("Failed to delete S3 object {}: {}", objectKey, ex.getMessage());
		}
	}

	private String buildPresignedUrl(String method, ResolvedTarget target, Map<String, String> signedHeaders,
			Instant now, long expiresSeconds) {
		String amzDate = AMZ_DATE_FORMAT.format(now);
		String dateStamp = DATE_STAMP_FORMAT.format(now);
		String region = resolveRegion();
		String credentialScope = dateStamp + "/" + region + "/s3/aws4_request";
		String signedHeaderNames = String.join(";", signedHeaders.keySet());

		Map<String, String> queryParams = new TreeMap<>();
		queryParams.put("X-Amz-Algorithm", ALGORITHM);
		queryParams.put("X-Amz-Credential", this.s3.accessKeyId().trim() + "/" + credentialScope);
		queryParams.put("X-Amz-Date", amzDate);
		queryParams.put("X-Amz-Expires", String.valueOf(expiresSeconds));
		queryParams.put("X-Amz-SignedHeaders", signedHeaderNames);

		String canonicalQuery = buildCanonicalQuery(queryParams);
		String signature = signRequest(method, target.canonicalUri(), canonicalQuery, signedHeaders, UNSIGNED_PAYLOAD,
				amzDate, dateStamp, region);
		return target.uri().toString() + "?" + canonicalQuery + "&X-Amz-Signature=" + signature;
	}

	private String buildAuthorizationHeader(String method, String canonicalUri, String canonicalQuery,
			Map<String, String> signedHeaders, String payloadHash, Instant now) {
		String amzDate = AMZ_DATE_FORMAT.format(now);
		String dateStamp = DATE_STAMP_FORMAT.format(now);
		String region = resolveRegion();
		String credentialScope = dateStamp + "/" + region + "/s3/aws4_request";
		String signedHeaderNames = String.join(";", signedHeaders.keySet());
		String signature = signRequest(method, canonicalUri, canonicalQuery, signedHeaders, payloadHash, amzDate,
				dateStamp, region);
		return ALGORITHM + " Credential=" + this.s3.accessKeyId().trim() + "/" + credentialScope + ", SignedHeaders="
				+ signedHeaderNames + ", Signature=" + signature;
	}

	private String signRequest(String method, String canonicalUri, String canonicalQuery,
			Map<String, String> signedHeaders, String payloadHash, String amzDate, String dateStamp, String region) {
		StringBuilder canonicalHeaders = new StringBuilder();
		for (Map.Entry<String, String> entry : signedHeaders.entrySet()) {
			canonicalHeaders.append(entry.getKey()).append(':').append(entry.getValue().trim()).append('\n');
		}
		String signedHeaderNames = String.join(";", signedHeaders.keySet());

		String canonicalRequest = method + "\n" + canonicalUri + "\n" + canonicalQuery + "\n" + canonicalHeaders + "\n"
				+ signedHeaderNames + "\n" + payloadHash;

		String credentialScope = dateStamp + "/" + region + "/s3/aws4_request";
		String stringToSign = ALGORITHM + "\n" + amzDate + "\n" + credentialScope + "\n"
				+ sha256Hex(canonicalRequest.getBytes(StandardCharsets.UTF_8));

		byte[] signingKey = deriveSigningKey(this.s3.secretAccessKey().trim(), dateStamp, region, "s3");
		return HexFormat.of().formatHex(hmacSha256(signingKey, stringToSign));
	}

	private ResolvedTarget resolveTarget(String objectKey) {
		String cleanKey = objectKey.startsWith("/") ? objectKey.substring(1) : objectKey;
		String encodedKey = encodeUriPath(cleanKey);
		String scheme = this.baseEndpoint.getScheme();
		int port = this.baseEndpoint.getPort();
		boolean nonDefaultPort = port != -1 && !((port == 80 && "http".equalsIgnoreCase(scheme))
				|| (port == 443 && "https".equalsIgnoreCase(scheme)));

		if (this.s3.pathStyleAccess()) {
			String hostHeader = nonDefaultPort ? this.baseEndpoint.getHost() + ":" + port : this.baseEndpoint.getHost();
			String canonicalUri = "/" + encodeRfc3986(this.s3.bucket().trim()) + "/" + encodedKey;
			URI uri = URI.create(scheme + "://" + hostHeader + canonicalUri);
			return new ResolvedTarget(uri, hostHeader, canonicalUri);
		}
		String virtualHost = this.s3.bucket().trim() + "." + this.baseEndpoint.getHost();
		String hostHeader = nonDefaultPort ? virtualHost + ":" + port : virtualHost;
		String canonicalUri = "/" + encodedKey;
		URI uri = URI.create(scheme + "://" + hostHeader + canonicalUri);
		return new ResolvedTarget(uri, hostHeader, canonicalUri);
	}

	private String resolveRegion() {
		return isBlank(this.s3.region()) ? "us-east-1" : this.s3.region().trim();
	}

	private static String buildCanonicalQuery(Map<String, String> sortedParams) {
		StringBuilder sb = new StringBuilder();
		for (Map.Entry<String, String> entry : sortedParams.entrySet()) {
			if (!sb.isEmpty()) {
				sb.append('&');
			}
			sb.append(encodeRfc3986(entry.getKey())).append('=').append(encodeRfc3986(entry.getValue()));
		}
		return sb.toString();
	}

	private static String encodeUriPath(String path) {
		StringBuilder sb = new StringBuilder();
		for (int i = 0; i < path.length(); i++) {
			char ch = path.charAt(i);
			if (ch == '/') {
				sb.append('/');
			}
			else {
				sb.append(encodeRfc3986(String.valueOf(ch)));
			}
		}
		return sb.toString();
	}

	private static String encodeRfc3986(String value) {
		byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
		StringBuilder sb = new StringBuilder(bytes.length * 2);
		for (byte b : bytes) {
			int unsigned = b & 0xFF;
			if ((unsigned >= 'A' && unsigned <= 'Z') || (unsigned >= 'a' && unsigned <= 'z')
					|| (unsigned >= '0' && unsigned <= '9') || unsigned == '-' || unsigned == '_' || unsigned == '.'
					|| unsigned == '~') {
				sb.append((char) unsigned);
			}
			else {
				sb.append('%');
				sb.append(Character.toUpperCase(Character.forDigit((unsigned >> 4) & 0xF, 16)));
				sb.append(Character.toUpperCase(Character.forDigit(unsigned & 0xF, 16)));
			}
		}
		return sb.toString();
	}

	private static byte[] deriveSigningKey(String secretKey, String dateStamp, String region, String service) {
		byte[] kDate = hmacSha256(("AWS4" + secretKey).getBytes(StandardCharsets.UTF_8), dateStamp);
		byte[] kRegion = hmacSha256(kDate, region);
		byte[] kService = hmacSha256(kRegion, service);
		return hmacSha256(kService, "aws4_request");
	}

	private static byte[] hmacSha256(byte[] key, String data) {
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(key, "HmacSHA256"));
			return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
		}
		catch (GeneralSecurityException ex) {
			throw new IllegalStateException("Unable to compute HMAC-SHA256", ex);
		}
	}

	private static String sha256Hex(byte[] data) {
		try {
			MessageDigest digest = MessageDigest.getInstance("SHA-256");
			return HexFormat.of().formatHex(digest.digest(data));
		}
		catch (GeneralSecurityException ex) {
			throw new IllegalStateException("Unable to compute SHA-256", ex);
		}
	}

	private static boolean isBlank(String value) {
		return value == null || value.isBlank();
	}

	private record ResolvedTarget(URI uri, String hostHeader, String canonicalUri) {
	}

}
