package com.example.poultry.common.exception;

import java.util.List;
import java.util.Map;

import com.example.poultry.common.response.ApiError;
import com.example.poultry.common.response.ApiResponse;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<ApiResponse<Void>> handleValidation(MethodArgumentNotValidException ex) {
		List<Object> details = ex.getBindingResult()
			.getFieldErrors()
			.stream()
			.map(fe -> (Object) Map.of("field", fe.getField(), "issue",
					fe.getDefaultMessage() == null ? "invalid value" : fe.getDefaultMessage()))
			.toList();
		ApiError error = new ApiError(ErrorCode.VALIDATION_ERROR.name(), "Request validation failed", details);
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler({ ConstraintViolationException.class, HttpMessageNotReadableException.class,
			MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class,
			MissingServletRequestPartException.class })
	public ResponseEntity<ApiResponse<Void>> handleBadRequest(Exception ex) {
		log.warn("Invalid request payload or parameter: {}", ex.getMessage());
		ApiError error = ApiError.of(ErrorCode.VALIDATION_ERROR.name(), "Invalid request payload or parameters");
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(MaxUploadSizeExceededException.class)
	public ResponseEntity<ApiResponse<Void>> handleMaxUploadSize(MaxUploadSizeExceededException ex) {
		log.warn("Uploaded file exceeds limit: {}", ex.getMessage());
		ApiError error = ApiError.of(ErrorCode.VALIDATION_ERROR.name(), "Uploaded file exceeds maximum allowed size");
		return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(NoResourceFoundException.class)
	public ResponseEntity<ApiResponse<Void>> handleNotFound(NoResourceFoundException ex) {
		log.warn("Resource not found: {}", ex.getMessage());
		ApiError error = ApiError.of(ErrorCode.RESOURCE_NOT_FOUND.name(), "Requested resource was not found");
		return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	public ResponseEntity<ApiResponse<Void>> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
		log.warn("Method not supported: {}", ex.getMessage());
		ApiError error = ApiError.of(ErrorCode.VALIDATION_ERROR.name(),
				"HTTP method is not supported for this endpoint");
		return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(HttpMediaTypeNotSupportedException.class)
	public ResponseEntity<ApiResponse<Void>> handleMediaTypeNotSupported(HttpMediaTypeNotSupportedException ex) {
		log.warn("Media type not supported: {}", ex.getMessage());
		ApiError error = ApiError.of(ErrorCode.VALIDATION_ERROR.name(), "Unsupported Content-Type");
		return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(DataIntegrityViolationException.class)
	public ResponseEntity<ApiResponse<Void>> handleDataIntegrity(DataIntegrityViolationException ex) {
		log.warn("Database integrity violation: {}", ex.getMostSpecificCause().getMessage());
		ApiError error = ApiError.of(ErrorCode.RESOURCE_CONFLICT.name(),
				"Request conflicts with existing data or database constraints");
		return ResponseEntity.status(HttpStatus.CONFLICT).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(AuthenticationException.class)
	public ResponseEntity<ApiResponse<Void>> handleAuthentication(AuthenticationException ex) {
		log.warn("Authentication failed: {}", ex.getMessage());
		ApiError error = ApiError.of(ErrorCode.UNAUTHENTICATED.name(), "Authentication is required");
		return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(AccessDeniedException.class)
	public ResponseEntity<ApiResponse<Void>> handleAccessDenied(AccessDeniedException ex) {
		log.warn("Access denied: {}", ex.getMessage());
		ApiError error = ApiError.of(ErrorCode.FORBIDDEN.name(), "You do not have permission to perform this action");
		return ResponseEntity.status(HttpStatus.FORBIDDEN).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(BusinessException.class)
	public ResponseEntity<ApiResponse<Void>> handleBusiness(BusinessException ex) {
		log.warn("Business error [{}]: {}", ex.getCode(), ex.getMessage());
		ApiError error = ApiError.of(ex.getCode(), ex.getMessage());
		return ResponseEntity.status(ex.getHttpStatus()).body(ApiResponse.failure(error, null));
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<ApiResponse<Void>> handleGeneric(Exception ex) {
		log.error("Unhandled exception", ex);
		ApiError error = ApiError.of(ErrorCode.INTERNAL_ERROR.name(), "Unexpected error");
		return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(ApiResponse.failure(error, null));
	}

}