package com.example.poultry.reporting.dto.response;

import java.util.List;

import com.example.poultry.aiintegration.dto.response.AnalysisJobResponse;
import com.example.poultry.alert.dto.response.AlertResponse;
import com.example.poultry.farm.dto.response.FarmResponse;
import com.example.poultry.farm.dto.response.HouseResponse;
import com.example.poultry.iot.dto.response.SensorReadingResponse;

public record DashboardSummaryResponse(DashboardCounts counts, List<FarmResponse> farms, List<HouseResponse> houses,
		List<AlertResponse> openAlerts, List<SensorReadingResponse> latestSensors, List<AnalysisJobResponse> latestAI) {

	public record DashboardCounts(long totalFarms, long totalHouses, long activeFlocks, long onlineDevices,
			long openAlerts) {
	}

}
