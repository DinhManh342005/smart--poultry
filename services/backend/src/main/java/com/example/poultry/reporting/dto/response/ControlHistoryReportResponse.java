package com.example.poultry.reporting.dto.response;

import java.util.List;

import com.example.poultry.common.response.PageResponse;
import com.example.poultry.control.dto.response.ControlDecisionResponse;
import com.example.poultry.iot.dto.response.DeviceCommandDetailResponse;

public record ControlHistoryReportResponse(PageResponse<DeviceCommandDetailResponse> commands,
		List<ControlDecisionResponse> decisions) {

}
