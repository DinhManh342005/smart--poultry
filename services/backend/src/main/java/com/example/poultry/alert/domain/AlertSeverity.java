package com.example.poultry.alert.domain;

public enum AlertSeverity {

	INFO(1), WARNING(2), CRITICAL(3);

	private final int rank;

	AlertSeverity(int rank) {
		this.rank = rank;
	}

	public boolean isHigherThan(AlertSeverity other) {
		return other != null && this.rank > other.rank;
	}

}
