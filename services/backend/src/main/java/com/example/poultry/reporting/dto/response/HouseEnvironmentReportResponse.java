package com.example.poultry.reporting.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import com.example.poultry.farm.dto.response.HouseResponse;
import com.example.poultry.iot.domain.SensorMetric;
import com.example.poultry.iot.dto.response.SensorReadingResponse;

public record HouseEnvironmentReportResponse(HouseResponse house, Instant from, Instant to, String zoneId,
		List<MetricSeriesSummary> metrics) {

	public record MetricSeriesSummary(SensorMetric metric, String unit, int sampleCount, BigDecimal minValue,
			BigDecimal maxValue, BigDecimal avgValue, BigDecimal latestValue, List<SensorReadingResponse> series) {
	}

}
