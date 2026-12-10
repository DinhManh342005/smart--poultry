package com.example.poultry.flock.domain;

public enum FlockEventType {

	MORTALITY, CULLING, VACCINATION, TREATMENT, MOVEMENT, TRANSFER_OUT, ADDITION, OTHER;

	public boolean reducesCount() {
		return this == MORTALITY || this == CULLING || this == TRANSFER_OUT;
	}

	public boolean increasesCount() {
		return this == ADDITION;
	}

}
