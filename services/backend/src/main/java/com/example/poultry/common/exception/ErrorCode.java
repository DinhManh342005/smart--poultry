package com.example.poultry.common.exception;

import org.springframework.http.HttpStatus;

public enum ErrorCode {

	VALIDATION_ERROR(HttpStatus.BAD_REQUEST), UNAUTHENTICATED(HttpStatus.UNAUTHORIZED), FORBIDDEN(HttpStatus.FORBIDDEN),
	RESOURCE_NOT_FOUND(HttpStatus.NOT_FOUND), RESOURCE_CONFLICT(HttpStatus.CONFLICT),
	BUSINESS_RULE_VIOLATION(HttpStatus.UNPROCESSABLE_ENTITY), DEVICE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE),
	AI_SERVICE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE), AI_RESPONSE_INVALID(HttpStatus.UNPROCESSABLE_ENTITY),
	INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR);

	private final HttpStatus httpStatus;

	ErrorCode(HttpStatus httpStatus) {
		this.httpStatus = httpStatus;
	}

	public HttpStatus getHttpStatus() {
		return this.httpStatus;
	}

}
