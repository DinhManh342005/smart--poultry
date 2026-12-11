package com.example.poultry.alert.service;

import java.util.Map;

import com.example.poultry.alert.domain.AlertSeverity;
import com.example.poultry.alert.domain.AlertType;
import com.example.poultry.alert.dto.response.AlertResponse;

public interface AlertPublisher {

	AlertResponse publishOrDeduplicate(AlertDraft draft);

	record AlertDraft(AlertType alertType, AlertSeverity severity, String houseId, String flockId, String deviceId,
			String title, String description, Map<String, Object> evidence, String deduplicationKey) {
	}

}
