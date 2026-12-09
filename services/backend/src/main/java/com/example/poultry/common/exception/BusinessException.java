package com.example.poultry.common.exception;

import org.springframework.http.HttpStatus;

public class BusinessException extends RuntimeException {

	private final String code;

	private final HttpStatus httpStatus;

	public BusinessException(ErrorCode errorCode, String message) {
		super(message);
		this.code = errorCode.name();
		this.httpStatus = errorCode.getHttpStatus();
	}

	public BusinessException(String code, String message) {
		super(message);
		this.code = code;
		this.httpStatus = HttpStatus.UNPROCESSABLE_ENTITY;
	}

	public String getCode() {
		return this.code;
	}

	public HttpStatus getHttpStatus() {
		return this.httpStatus;
	}

}