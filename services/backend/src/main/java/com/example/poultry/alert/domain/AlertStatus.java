package com.example.poultry.alert.domain;

public enum AlertStatus {

	OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED, DISMISSED;

	public boolean isTerminal() {
		return this == RESOLVED || this == DISMISSED;
	}

}
