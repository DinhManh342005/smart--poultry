package com.example.poultry.control.dto.request;

import java.util.Map;

import com.example.poultry.iot.domain.CommandType;
import jakarta.validation.constraints.Size;

public record AcceptRecommendationRequest(@Size(max = 100) String deviceId, CommandType commandType,
		Map<String, Object> desiredState, @Size(max = 500) String note) {

}
