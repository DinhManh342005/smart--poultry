package vn.edu.smartpoultry.android.data.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

@Serializable
data class ApiResponse<T>(
    val success: Boolean = false,
    val data: T? = null,
    val meta: JsonObject? = null,
    val error: ApiErrorDto? = null,
)

@Serializable
data class ApiErrorDto(
    val code: String = "UNKNOWN_ERROR",
    val message: String = "Đã xảy ra lỗi",
    val details: List<JsonElement> = emptyList(),
)

@Serializable
data class PageResponse<T>(
    val content: List<T> = emptyList(),
    val totalElements: Long = 0,
    val totalPages: Int = 0,
    val page: Int = 0,
    val size: Int = 20,
)

@Serializable
data class LoginRequest(
    val username: String,
    val password: String,
)

@Serializable
data class LoginResponseData(
    val accessToken: String,
    val refreshToken: String? = null,
    val expiresIn: Long = 3600,
    val user: AuthUserSummary,
)

@Serializable
data class AuthUserSummary(
    val id: String,
    val username: String,
    val roles: List<String> = emptyList(),
)

@Serializable
data class UserProfileDto(
    val id: String,
    val username: String,
    val email: String? = null,
    val fullName: String? = null,
    val roles: List<String> = emptyList(),
    val houseAssignments: List<String> = emptyList(),
)

@Serializable
data class DashboardSummaryDto(
    val counts: DashboardCountsDto = DashboardCountsDto(),
    val farms: List<FarmDto> = emptyList(),
    val houses: List<HouseDto> = emptyList(),
    val openAlerts: List<AlertDto> = emptyList(),
    val latestSensors: List<SensorReadingDto> = emptyList(),
    val latestAI: List<AnalysisJobDto> = emptyList(),
)

@Serializable
data class DashboardCountsDto(
    val totalFarms: Long = 0,
    val totalHouses: Long = 0,
    val activeFlocks: Long = 0,
    val onlineDevices: Long = 0,
    val openAlerts: Long = 0,
)

@Serializable
data class FarmDto(
    val id: String,
    val code: String,
    val name: String,
    val address: String? = null,
    val status: String = "ACTIVE",
)

@Serializable
data class HouseDto(
    val id: String,
    val farmId: String,
    val farmCode: String? = null,
    val farmName: String? = null,
    val code: String,
    val name: String,
    val capacity: Int = 0,
    val status: String = "ACTIVE",
)

@Serializable
data class LatestHouseSensorsDto(
    val houseId: String,
    val sensors: List<SensorReadingDto> = emptyList(),
)

@Serializable
data class SensorReadingDto(
    val id: String? = null,
    val deviceId: String = "",
    val deviceCode: String? = null,
    val houseId: String = "",
    val zoneId: String? = null,
    val metric: String = "",
    val value: Double = 0.0,
    val unit: String = "",
    val measuredAt: String = "",
    val receivedAt: String? = null,
    val qualityStatus: String = "GOOD",
    val sourceType: String? = null,
)

@Serializable
data class AlertDto(
    val id: String,
    val alertType: String = "",
    val severity: String = "INFO",
    val houseId: String? = null,
    val flockId: String? = null,
    val deviceId: String? = null,
    val title: String = "",
    val description: String? = null,
    val status: String = "OPEN",
    val createdAt: String = "",
    val updatedAt: String? = null,
)

@Serializable
data class UpdateAlertStatusRequest(
    val status: String,
)

@Serializable
data class DeviceDto(
    val id: String,
    val houseId: String? = null,
    val zoneId: String? = null,
    val deviceCode: String,
    val deviceType: String = "GATEWAY",
    val protocol: String? = null,
    val status: String = "OFFLINE",
    val lastSeenAt: String? = null,
)

@Serializable
data class ControlModeDto(
    val houseId: String,
    val mode: String = "MANUAL",
    val policyId: String? = null,
    val enabled: Boolean = true,
)

@Serializable
data class ControlDecisionDto(
    val id: String,
    val houseId: String,
    val mode: String = "AI_ASSISTED",
    val triggerType: String = "RISK_EVALUATION",
    val decision: JsonObject? = null,
    val executed: Boolean = false,
    val commandId: String? = null,
    val createdAt: String = "",
)

@Serializable
data class CreateDeviceCommandRequest(
    val commandType: String,
    val desiredState: Map<String, Int> = emptyMap(),
    val sourceMode: String = "MANUAL",
    val idempotencyKey: String? = null,
)

@Serializable
data class CommandCreatedDto(
    val commandId: String,
    val status: String,
    val issuedAt: String? = null,
)

@Serializable
data class DeviceCommandDetailDto(
    val commandId: String? = null,
    val id: String? = null,
    val deviceId: String = "",
    val commandType: String = "",
    val sourceMode: String = "MANUAL",
    val status: String = "PENDING",
    val issuedAt: String = "",
    val executedAt: String? = null,
    val failureReason: String? = null,
) {
    fun effectiveId(): String = commandId ?: id ?: ""
}

@Serializable
data class MediaFileDto(
    val id: String,
    val storageKey: String? = null,
    val originalFilename: String? = null,
    val mediaType: String = "IMAGE",
    val fileSizeBytes: Long = 0,
    val houseId: String? = null,
    val flockId: String? = null,
    val sourceType: String = "REAL_OBSERVATION",
    val uploadStatus: String? = "READY",
    val createdAt: String = "",
)

@Serializable
data class CreateAnalysisJobRequest(
    val taskType: String = "DETECTION",
)

@Serializable
data class AnalysisJobCreatedDto(
    val jobId: String,
    val status: String,
    val taskType: String,
)

@Serializable
data class AnalysisJobDto(
    val id: String,
    val mediaId: String? = null,
    val taskType: String = "DETECTION",
    val status: String = "QUEUED",
    val modelName: String? = null,
    val modelVersion: String? = null,
    val errorMessage: String? = null,
    val createdAt: String = "",
    val completedAt: String? = null,
)

@Serializable
data class AnalysisResultDto(
    val jobId: String,
    val resultSchemaVersion: String = "1.0",
    val result: JsonObject? = null,
    val createdAt: String = "",
)
