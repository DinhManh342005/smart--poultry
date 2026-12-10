package com.example.poultry.iot.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.iot.config.IotProperties;
import com.example.poultry.iot.domain.DeviceEntity;
import com.example.poultry.iot.repository.DeviceRepository;
import org.springframework.stereotype.Component;

@Component
public class DeviceTokenVerifier {

	private final DeviceRepository deviceRepository;

	private final IotProperties iotProperties;

	public DeviceTokenVerifier(DeviceRepository deviceRepository, IotProperties iotProperties) {
		this.deviceRepository = deviceRepository;
		this.iotProperties = iotProperties;
	}

	public DeviceEntity authenticateDevice(String deviceIdOrCode, String providedToken) {
		if (providedToken == null || providedToken.isBlank() || deviceIdOrCode == null || deviceIdOrCode.isBlank()) {
			throw new BusinessException(ErrorCode.UNAUTHENTICATED, "Device not registered or invalid token");
		}
		String trimmedId = deviceIdOrCode.trim();
		DeviceEntity device = this.deviceRepository.findById(trimmedId)
			.or(() -> this.deviceRepository.findByDeviceCodeIgnoreCase(trimmedId))
			.orElseThrow(
					() -> new BusinessException(ErrorCode.UNAUTHENTICATED, "Device not registered or invalid token"));

		String expectedToken = resolveExpectedToken(device);
		boolean matches = MessageDigest.isEqual(expectedToken.getBytes(StandardCharsets.UTF_8),
				providedToken.trim().getBytes(StandardCharsets.UTF_8));
		if (!matches) {
			throw new BusinessException(ErrorCode.UNAUTHENTICATED, "Device not registered or invalid token");
		}
		return device;
	}

	public DeviceEntity resolveDeviceOrThrowNotFound(String deviceIdOrCode) {
		String trimmedId = deviceIdOrCode.trim();
		return this.deviceRepository.findById(trimmedId)
			.or(() -> this.deviceRepository.findByDeviceCodeIgnoreCase(trimmedId))
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Device not found"));
	}

	private String resolveExpectedToken(DeviceEntity device) {
		Map<String, Object> configuration = device.getConfiguration();
		if (configuration != null && configuration.get("deviceToken") instanceof String perDeviceToken
				&& !perDeviceToken.isBlank()) {
			return perDeviceToken;
		}
		return this.iotProperties.sharedDeviceToken();
	}

}
