package com.example.poultry.common.util;

import java.security.SecureRandom;
import java.util.UUID;

/**
 * Generates RFC 9562 time-ordered UUID v7 strings (CHAR(36)) per ADR-001.
 */
public final class UuidV7Generator {

	private static final SecureRandom RANDOM = new SecureRandom();

	private UuidV7Generator() {
	}

	public static String generate() {
		long timestampMs = System.currentTimeMillis();
		long randA = RANDOM.nextLong() & 0x0FFFL;
		long randB = RANDOM.nextLong() & 0x3FFFFFFFFFFFFFFFL;

		long msb = ((timestampMs & 0xFFFFFFFFFFFFL) << 16) | 0x7000L | randA;
		long lsb = 0x8000000000000000L | randB;
		return new UUID(msb, lsb).toString();
	}

}
