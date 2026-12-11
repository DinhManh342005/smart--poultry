package com.example.poultry.reporting.dto.response;

import java.math.BigDecimal;
import java.util.List;

import com.example.poultry.care.dto.response.CareRecordResponse;
import com.example.poultry.care.dto.response.FeedRecordResponse;
import com.example.poultry.care.dto.response.VaccinationResponse;
import com.example.poultry.care.dto.response.WaterRecordResponse;
import com.example.poultry.flock.dto.response.FlockDailyRecordResponse;
import com.example.poultry.flock.dto.response.FlockEventResponse;
import com.example.poultry.flock.dto.response.FlockResponse;

public record FlockReportResponse(FlockResponse flock, FlockReportSummary summary,
		List<FlockDailyRecordResponse> timeline, List<FlockEventResponse> events, List<FeedRecordResponse> feedRecords,
		List<WaterRecordResponse> waterRecords, List<CareRecordResponse> careRecords,
		List<VaccinationResponse> vaccinations) {

	public record FlockReportSummary(BigDecimal totalFeedKg, BigDecimal totalWaterL, int totalMortalityCount,
			int totalCulledCount, BigDecimal survivalRatePercent) {
	}

}
