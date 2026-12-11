package com.example.poultry.aiintegration.service;

import java.util.List;
import java.util.Map;

public interface RecommendationRegistry {

	List<Map<String, Object>> registerAdvisoryRecommendations(String houseId, Map<String, Object> inputContext,
			List<Map<String, Object>> recommendations);

}
