package com.example.poultry.iot.domain;

import java.math.BigDecimal;

public enum SensorMetric {

	TEMPERATURE("CEL", new BigDecimal("-40"), new BigDecimal("85")),
	HUMIDITY("PERCENT", BigDecimal.ZERO, new BigDecimal("100")),
	AIR_QUALITY("INDEX", BigDecimal.ZERO, new BigDecimal("500")), CO2("PPM", BigDecimal.ZERO, new BigDecimal("10000")),
	NH3("PPM", BigDecimal.ZERO, new BigDecimal("100")),
	LIGHT_INTENSITY("LUX", BigDecimal.ZERO, new BigDecimal("100000"));

	private final String expectedUnit;

	private final BigDecimal minValid;

	private final BigDecimal maxValid;

	SensorMetric(String expectedUnit, BigDecimal minValid, BigDecimal maxValid) {
		this.expectedUnit = expectedUnit;
		this.minValid = minValid;
		this.maxValid = maxValid;
	}

	public String getExpectedUnit() {
		return this.expectedUnit;
	}

	public BigDecimal getMinValid() {
		return this.minValid;
	}

	public BigDecimal getMaxValid() {
		return this.maxValid;
	}

	public boolean isWithinEngineeringRange(BigDecimal value) {
		return value != null && value.compareTo(this.minValid) >= 0 && value.compareTo(this.maxValid) <= 0;
	}

}
