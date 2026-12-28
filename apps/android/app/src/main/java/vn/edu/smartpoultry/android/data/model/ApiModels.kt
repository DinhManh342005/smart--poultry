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
data class HouseThresholdDto(
    val id: String = "",
    val houseId: String = "",
    val metric: String = "",
    val minNormal: JsonElement? = null,
    val maxNormal: JsonElement? = null,
    val minAttention: JsonElement? = null,
    val maxAttention: JsonElement? = null,
    val minCritical: JsonElement? = null,
    val maxCritical: JsonElement? = null,
    val unit: String? = null,
    val updatedAt: String? = null,
) {
    fun minNormalValue(): Double? = minNormal.asDoubleOrNull()
    fun maxNormalValue(): Double? = maxNormal.asDoubleOrNull()
    fun minAttentionValue(): Double? = minAttention.asDoubleOrNull()
    fun maxAttentionValue(): Double? = maxAttention.asDoubleOrNull()
    fun minCriticalValue(): Double? = minCritical.asDoubleOrNull()
    fun maxCriticalValue(): Double? = maxCritical.asDoubleOrNull()

    fun classify(value: Double): String {
        val minN = minNormalValue()
        val maxN = maxNormalValue()
        val minA = minAttentionValue()
        val maxA = maxAttentionValue()
        fun inRange(lo: Double?, hi: Double?): Boolean =
            (lo == null || value >= lo) && (hi == null || value <= hi)
        if (inRange(minN, maxN)) return "NORMAL"
        if (inRange(minA, maxA)) return "ATTENTION"
        return "CRITICAL"
    }
}

private fun JsonElement?.asDoubleOrNull(): Double? {
    val primitive = this as? kotlinx.serialization.json.JsonPrimitive ?: return null
    return primitive.content.toDoubleOrNull()
}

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
    val configuration: JsonObject? = null,
) {
    fun isActuator(): Boolean = deviceType.uppercase().startsWith("ACTUATOR_")

    fun isControllable(): Boolean = isActuator() || deviceType.equals("GATEWAY", ignoreCase = true)

    fun isFan(): Boolean = deviceType.uppercase() in setOf("ACTUATOR_FAN", "ACTUATOR_VENT", "GATEWAY")

    fun isHeater(): Boolean = deviceType.equals("ACTUATOR_HEATER", ignoreCase = true)
}

@Serializable
data class ControlModeDto(
    val houseId: String,
    val mode: String = "MANUAL",
    val policyId: String? = null,
    val enabled: Boolean = true,
    val changedBy: String? = null,
    val changedAt: String? = null,
)

@Serializable
data class UpdateControlModeRequest(
    val mode: String,
    val policyId: String? = null,
    val enabled: Boolean = true,
)

@Serializable
data class ControlPolicyDto(
    val id: String,
    val houseId: String = "",
    val name: String = "",
    val version: Int = 1,
    val active: Boolean = false,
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
data class RecommendationDecisionDto(
    val recommendationId: String? = null,
    val houseId: String? = null,
    val status: String? = null,
    val executed: Boolean = false,
    val commandId: String? = null,
    val commandStatus: String? = null,
    val deviceId: String? = null,
    val commandType: String? = null,
)

@Serializable
data class CreateDeviceCommandRequest(
    val commandType: String,
    val desiredState: JsonObject = JsonObject(emptyMap()),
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
    val desiredState: JsonObject? = null,
    val sourceMode: String = "MANUAL",
    val status: String = "PENDING",
    val issuedAt: String = "",
    val executedAt: String? = null,
    val acknowledgedAt: String? = null,
    val failedAt: String? = null,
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
    val mimeType: String? = null,
    val fileSizeBytes: Long = 0,
    val fileSize: Long = 0,
    val houseId: String? = null,
    val flockId: String? = null,
    val sourceType: String = "REAL_OBSERVATION",
    val status: String? = null,
    val uploadStatus: String? = null,
    val createdAt: String = "",
) {
    fun effectiveStatus(): String = (status ?: uploadStatus ?: "READY").uppercase()
}

@Serializable
data class CreateAnalysisJobRequest(
    val taskType: String = "DETECTION",
    val modelName: String? = "chicken_yolov11s_finetuned",
    val parameters: JsonObject? = null,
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
    val error: String? = null,
    val errorMessage: String? = null,
    val createdAt: String = "",
    val completedAt: String? = null,
) {
    fun effectiveError(): String? = errorMessage ?: error
}

@Serializable
data class AnalysisResultDto(
    val jobId: String,
    val resultSchemaVersion: String = "1.0",
    val result: JsonObject? = null,
    val createdAt: String = "",
)

@Serializable
data class RiskEvaluationRequest(
    val houseId: String,
)

@Serializable
data class RiskEvaluationDto(
    val houseId: String = "",
    val flockId: String? = null,
    val flockAgeDays: Int? = null,
    val flockStage: String? = null,
    val level: String = "LOW",
    val evidence: List<JsonObject> = emptyList(),
    val recommendations: List<JsonObject> = emptyList(),
    val contributingFactors: JsonObject? = null,
    val ruleVersion: String? = null,
    val modelName: String? = null,
    val modelVersion: String? = null,
    val generatedAt: String? = null,
    val warnings: List<JsonObject> = emptyList(),
)

@Serializable
data class ForecastRequest(
    val houseId: String,
    val metric: String,
    val horizonMinutes: Int = 60,
    val historyMinutes: Int = 360,
)

@Serializable
data class ForecastDto(
    val houseId: String = "",
    val metric: String = "TEMPERATURE",
    val horizonMinutes: Int = 60,
    val targetTime: String? = null,
    val value: Double = 0.0,
    val uncertainty: Double? = null,
    val forecasts: List<JsonObject> = emptyList(),
    val baselineComparison: JsonObject? = null,
    val modelName: String? = null,
    val modelVersion: String? = null,
    val generatedAt: String? = null,
    val warnings: List<JsonObject> = emptyList(),
)

@Serializable
data class AnomalyRequest(
    val houseId: String,
    val metric: String,
    val sensitivity: Double = 2.0,
)

@Serializable
data class AnomalyDto(
    val houseId: String = "",
    val metric: String = "TEMPERATURE",
    val anomalyScore: Double = 0.0,
    val flags: List<JsonObject> = emptyList(),
    val evidence: JsonObject? = null,
    val baselineMethod: String? = null,
    val modelName: String? = null,
    val modelVersion: String? = null,
    val generatedAt: String? = null,
    val warnings: List<JsonObject> = emptyList(),
)

// ===== Farm / House / Threshold / Device CRUD =====
@Serializable
data class CreateFarmRequest(
    val code: String,
    val name: String,
    val address: String? = null,
    val status: String = "ACTIVE",
)

@Serializable
data class CreateHouseRequest(
    val farmId: String,
    val code: String,
    val name: String,
    val capacity: Int,
    val status: String = "ACTIVE",
)

@Serializable
data class UpsertHouseThresholdRequest(
    val metric: String,
    val minNormal: Double? = null,
    val maxNormal: Double? = null,
    val minAttention: Double? = null,
    val maxAttention: Double? = null,
    val minCritical: Double? = null,
    val maxCritical: Double? = null,
    val unit: String? = null,
)

@Serializable
data class RegisterDeviceRequest(
    val houseId: String,
    val deviceCode: String,
    val deviceType: String,
    val protocol: String = "HTTP",
)

@Serializable
data class UpsertControlPolicyRequest(
    val name: String,
    val config: JsonObject,
    val safetyBounds: JsonObject,
    val active: Boolean = true,
)

// ===== Flock Management =====
@Serializable
data class FlockDto(
    val id: String,
    val houseId: String = "",
    val code: String = "",
    val breedType: String? = null,
    val startDate: String = "",
    val initialCount: Int = 0,
    val currentCount: Int = 0,
    val ageInDays: Int = 0,
    val developmentStage: String = "BROODING",
    val status: String = "ACTIVE",
    val sourceType: String? = null,
    val notes: String? = null,
    val completedAt: String? = null,
)

@Serializable
data class CreateFlockRequest(
    val houseId: String,
    val code: String,
    val breedType: String? = null,
    val startDate: String,
    val initialCount: Int,
    val sourceType: String = "MANUAL_ENTRY",
    val notes: String? = null,
)

@Serializable
data class FlockDailyRecordDto(
    val id: String = "",
    val flockId: String = "",
    val recordDate: String = "",
    val ageInDays: Int = 0,
    val currentCount: Int = 0,
    val averageWeight: JsonElement? = null,
    val feedAmount: JsonElement? = null,
    val waterAmount: JsonElement? = null,
    val mortalityCount: Int = 0,
    val cullCount: Int = 0,
    val notes: String? = null,
)

@Serializable
data class CreateFlockDailyRecordRequest(
    val recordDate: String,
    val currentCount: Int? = null,
    val averageWeight: Double? = null,
    val feedAmount: Double? = null,
    val waterAmount: Double? = null,
    val mortalityCount: Int = 0,
    val cullCount: Int = 0,
    val sourceType: String = "MANUAL_ENTRY",
    val notes: String? = null,
)

@Serializable
data class FlockEventDto(
    val id: String = "",
    val flockId: String = "",
    val eventType: String = "OTHER",
    val quantity: Int = 0,
    val occurredAt: String = "",
    val reason: String? = null,
)

@Serializable
data class CreateFlockEventRequest(
    val eventType: String,
    val quantity: Int,
    val occurredAt: String,
    val reason: String? = null,
    val sourceType: String = "MANUAL_ENTRY",
)

// ===== Care & Knowledge =====
@Serializable
data class FeedTypeDto(
    val id: String,
    val code: String? = null,
    val name: String = "",
    val unit: String? = "kg",
    val stage: String? = null,
    val active: Boolean = true,
)

@Serializable
data class FeedRecordDto(
    val id: String = "",
    val flockId: String = "",
    val feedTypeId: String? = null,
    val feedTypeName: String? = null,
    val recordDate: String = "",
    val amount: JsonElement? = null,
    val unit: String? = "kg",
    val notes: String? = null,
)

@Serializable
data class CreateFeedRecordRequest(
    val recordDate: String,
    val amount: Double,
    val unit: String = "kg",
    val feedTypeId: String? = null,
    val sourceType: String = "MANUAL_ENTRY",
    val notes: String? = null,
)

@Serializable
data class WaterRecordDto(
    val id: String = "",
    val flockId: String = "",
    val recordDate: String = "",
    val amount: JsonElement? = null,
    val unit: String? = "L",
    val notes: String? = null,
)

@Serializable
data class CreateWaterRecordRequest(
    val recordDate: String,
    val amount: Double,
    val unit: String = "L",
    val sourceType: String = "MANUAL_ENTRY",
    val notes: String? = null,
)

@Serializable
data class CareScheduleDto(
    val id: String = "",
    val flockId: String = "",
    val title: String = "",
    val type: String = "INSPECTION",
    val scheduledAt: String = "",
    val frequency: String? = null,
    val assignee: String? = null,
    val description: String? = null,
    val status: String = "PENDING",
)

@Serializable
data class CreateCareScheduleRequest(
    val title: String,
    val type: String,
    val scheduledAt: String,
    val frequency: String = "ONCE",
    val description: String? = null,
    val sourceType: String = "MANUAL_ENTRY",
)

@Serializable
data class CompleteCareScheduleRequest(
    val completedAt: String,
    val result: String = "SUCCESS",
    val note: String? = null,
)

@Serializable
data class VaccinationDto(
    val id: String = "",
    val flockId: String = "",
    val vaccineName: String = "",
    val vaccineType: String? = null,
    val batchNumber: String? = null,
    val administeredAt: String = "",
    val dosage: String? = null,
    val route: String? = null,
    val notes: String? = null,
)

@Serializable
data class CreateVaccinationRequest(
    val vaccineName: String,
    val vaccineType: String = "LIVE",
    val administeredAt: String,
    val dosage: String? = null,
    val route: String = "DRINKING_WATER",
    val notes: String? = null,
    val sourceType: String = "MANUAL_ENTRY",
)

@Serializable
data class KnowledgeArticleDto(
    val id: String = "",
    val title: String = "",
    val slug: String = "",
    val content: String = "",
    val category: String = "HUSBANDRY",
    val sourceReference: String = "",
    val sourceType: String = "OFFICIAL_GUIDELINE",
    val tags: List<String> = emptyList(),
    val published: Boolean = true,
    val referenceOnly: Boolean = true,
)

// ===== Reports =====
@Serializable
data class EnvironmentMetricSummaryDto(
    val metric: String = "",
    val unit: String? = null,
    val sampleCount: Int = 0,
    val minValue: JsonElement? = null,
    val maxValue: JsonElement? = null,
    val avgValue: JsonElement? = null,
    val latestValue: JsonElement? = null,
    val series: List<SensorReadingDto> = emptyList(),
)

@Serializable
data class HouseEnvironmentReportDto(
    val house: HouseDto? = null,
    val from: String? = null,
    val to: String? = null,
    val metrics: List<EnvironmentMetricSummaryDto> = emptyList(),
)

@Serializable
data class FlockReportSummaryDto(
    val totalFeedKg: JsonElement? = null,
    val totalWaterL: JsonElement? = null,
    val totalMortalityCount: Int = 0,
    val totalCulledCount: Int = 0,
    val survivalRatePercent: JsonElement? = null,
)

@Serializable
data class FlockReportDto(
    val flock: FlockDto? = null,
    val summary: FlockReportSummaryDto = FlockReportSummaryDto(),
)

@Serializable
data class ControlHistoryReportDto(
    val commands: PageResponse<DeviceCommandDetailDto> = PageResponse(),
    val decisions: List<ControlDecisionDto> = emptyList(),
)

// ===== Profile, Admin Users & Audit Logs =====
@Serializable
data class UpdateOwnProfileRequest(
    val email: String? = null,
    val fullName: String? = null,
    val phone: String? = null,
)

@Serializable
data class AdminUserDto(
    val id: String,
    val username: String = "",
    val email: String? = null,
    val fullName: String? = null,
    val phone: String? = null,
    val isActive: Boolean = true,
    val isLocked: Boolean = false,
    val roles: List<String> = emptyList(),
    val houseAssignments: List<String> = emptyList(),
    val lastLoginAt: String? = null,
)

@Serializable
data class UpdateUserStatusRequest(
    val isActive: Boolean? = null,
    val isLocked: Boolean? = null,
)

@Serializable
data class AuditLogEntryDto(
    val id: String = "",
    val actorId: String? = null,
    val actorType: String = "USER",
    val action: String = "",
    val resourceType: String = "",
    val resourceId: String? = null,
    val outcome: String = "SUCCESS",
    val errorMessage: String? = null,
    val createdAt: String = "",
)

fun JsonElement?.asReadableString(fallback: String = "—"): String {
    val p = this as? kotlinx.serialization.json.JsonPrimitive ?: return fallback
    return p.content.ifBlank { fallback }
}
