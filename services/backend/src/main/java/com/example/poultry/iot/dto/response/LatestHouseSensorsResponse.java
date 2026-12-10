package com.example.poultry.iot.dto.response;

import java.util.List;

public record LatestHouseSensorsResponse(String houseId, List<SensorReadingResponse> sensors) {

}
