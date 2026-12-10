package com.example.poultry.flock.domain;

public enum FlockStage {

	BROODING, GROWING, FINISHING;

	public static FlockStage fromAgeInDays(int ageInDays) {
		if (ageInDays <= 14) {
			return BROODING;
		}
		if (ageInDays <= 28) {
			return GROWING;
		}
		return FINISHING;
	}

}
