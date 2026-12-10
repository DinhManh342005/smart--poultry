package com.example.poultry.farm.dto.response;

import java.util.List;

public record HouseOverviewResponse(HouseResponse house, long deviceCount, long flockCount, long openAlertCount,
		List<Object> latestSensors, Object activeFlock) {

}
