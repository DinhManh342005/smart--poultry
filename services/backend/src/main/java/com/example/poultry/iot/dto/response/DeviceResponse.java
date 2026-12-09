package com.example.poultry.iot.dto.response;

import java.time.Instant;
import java.util.Map;

import com.example.poultry.farm.service.HouseCatalogService.HouseDeviceLink;
import com.example.poultry.iot.domain.DeviceEntity;
import com.example.poultry.iot.domain.DeviceProtocol;
import com.example.poultry.iot.domain.DeviceStatus;
import com.example.poultry.iot.domain.DeviceType;

public record DeviceResponse(String id, String houseId, String zoneId, String deviceCode, DeviceType deviceType,
		DeviceProtocol protocol, String firmwareVersion, DeviceStatus status, Instant lastSeenAt,
		Map<String, Object> configuration, Instant createdAt, Instant updatedAt) {

	public static DeviceResponse from(DeviceEntity entity, HouseDeviceLink link) {
		return new DeviceResponse(entity.getId(), link == null ? null : link.houseId(),
				link == null ? null : link.zoneId(), entity.getDeviceCode(), entity.getDeviceType(),
				entity.getProtocol(), entity.getFirmwareVersion(), entity.getStatus(), entity.getLastSeenAt(),
				entity.getConfiguration(), entity.getCreatedAt(), entity.getUpdatedAt());
	}

}
