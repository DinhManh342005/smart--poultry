package com.example.poultry.iot.dto.response;

public record IngestTelemetryResponse(boolean accepted, String messageId, int storedCount, String reason) {

	public static IngestTelemetryResponse accepted(String messageId, int storedCount) {
		return new IngestTelemetryResponse(true, messageId, storedCount, null);
	}

	public static IngestTelemetryResponse duplicate(String messageId) {
		return new IngestTelemetryResponse(false, messageId, 0, "DUPLICATE_MESSAGE_ID");
	}

}
