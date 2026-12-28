package vn.edu.smartpoultry.android.data.repository

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.HttpException
import vn.edu.smartpoultry.android.data.local.SessionStore
import vn.edu.smartpoultry.android.data.model.AlertDto
import vn.edu.smartpoultry.android.data.model.AnalysisJobCreatedDto
import vn.edu.smartpoultry.android.data.model.AnalysisJobDto
import vn.edu.smartpoultry.android.data.model.AnalysisResultDto
import vn.edu.smartpoultry.android.data.model.ApiResponse
import vn.edu.smartpoultry.android.data.model.CommandCreatedDto
import vn.edu.smartpoultry.android.data.model.ControlDecisionDto
import vn.edu.smartpoultry.android.data.model.ControlModeDto
import vn.edu.smartpoultry.android.data.model.ControlPolicyDto
import vn.edu.smartpoultry.android.data.model.CreateAnalysisJobRequest
import vn.edu.smartpoultry.android.data.model.CreateDeviceCommandRequest
import vn.edu.smartpoultry.android.data.model.DashboardSummaryDto
import vn.edu.smartpoultry.android.data.model.DeviceCommandDetailDto
import vn.edu.smartpoultry.android.data.model.DeviceDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.HouseThresholdDto
import vn.edu.smartpoultry.android.data.model.LatestHouseSensorsDto
import vn.edu.smartpoultry.android.data.model.LoginRequest
import vn.edu.smartpoultry.android.data.model.MediaFileDto
import vn.edu.smartpoultry.android.data.model.RecommendationDecisionDto
import vn.edu.smartpoultry.android.data.model.RiskEvaluationDto
import vn.edu.smartpoultry.android.data.model.RiskEvaluationRequest
import vn.edu.smartpoultry.android.data.model.UpdateAlertStatusRequest
import vn.edu.smartpoultry.android.data.model.UpdateControlModeRequest
import vn.edu.smartpoultry.android.data.model.UserProfileDto
import vn.edu.smartpoultry.android.data.remote.ApiClientFactory
import vn.edu.smartpoultry.android.data.remote.SmartPoultryApi
import java.util.UUID

class ApiException(val code: String, override val message: String) : Exception(message)

class PoultryRepository(
    private val sessionStore: SessionStore,
    private val onUnauthorized: () -> Unit,
) {
    @Volatile
    private var cachedBaseUrl: String = sessionStore.baseUrl

    val okHttpClient: OkHttpClient = ApiClientFactory.buildOkHttpClient(
        tokenProvider = { sessionStore.accessToken },
        onUnauthorized = {
            sessionStore.clearSession()
            onUnauthorized()
        },
    )

    @Volatile
    private var api: SmartPoultryApi = ApiClientFactory.buildApi(cachedBaseUrl, okHttpClient)

    private fun currentApi(): SmartPoultryApi {
        val desired = sessionStore.baseUrl
        if (desired != cachedBaseUrl) {
            synchronized(this) {
                if (desired != cachedBaseUrl) {
                    cachedBaseUrl = desired
                    api = ApiClientFactory.buildApi(desired, okHttpClient)
                }
            }
        }
        return api
    }

    fun updateServerUrl(rawUrl: String) {
        sessionStore.baseUrl = rawUrl
    }

    fun canControlDevices(): Boolean {
        val roles = sessionStore.roles
        return roles.contains("ADMIN") || roles.contains("FARM_MANAGER")
    }

    fun isStaffOnly(): Boolean {
        val roles = sessionStore.roles
        return roles.contains("STAFF") && !canControlDevices()
    }

    fun filterVisibleHouses(houses: List<HouseDto>): List<HouseDto> {
        if (!isStaffOnly()) return houses
        val assigned = sessionStore.assignedHouseIds
        if (assigned.isEmpty()) return emptyList()
        return houses.filter { it.id in assigned || it.code in assigned }
    }

    fun mediaContentUrl(mediaId: String): String =
        "${sessionStore.baseUrl.trimEnd('/')}/media/$mediaId/content"

    suspend fun login(username: String, password: String): UserProfileDto {
        val loginData = unwrap { currentApi().login(LoginRequest(username.trim(), password)) }
        sessionStore.accessToken = loginData.accessToken
        sessionStore.username = loginData.user.username
        sessionStore.roles = loginData.user.roles.toSet()

        return runCatching {
            val profile = unwrap { currentApi().getCurrentProfile() }
            sessionStore.roles = profile.roles.toSet()
            sessionStore.assignedHouseIds = profile.houseAssignments.toSet()
            profile
        }.getOrElse {
            UserProfileDto(
                id = loginData.user.id,
                username = loginData.user.username,
                roles = loginData.user.roles,
            )
        }
    }

    fun logout() {
        sessionStore.clearSession()
    }

    suspend fun getDashboardSummary(): DashboardSummaryDto =
        unwrap { currentApi().getDashboardSummary() }

    suspend fun listHouses(): List<HouseDto> =
        filterVisibleHouses(unwrap { currentApi().listHouses() }.content)

    suspend fun getLatestHouseSensors(houseId: String): LatestHouseSensorsDto =
        unwrap { currentApi().getLatestHouseSensors(houseId) }

    suspend fun getHouseThresholds(houseId: String): List<HouseThresholdDto> =
        unwrap { currentApi().getHouseThresholds(houseId) }

    suspend fun listAlerts(houseId: String? = null): List<AlertDto> =
        unwrap { currentApi().listAlerts(houseId = houseId) }.content

    suspend fun acknowledgeAlert(alertId: String): AlertDto =
        unwrap { currentApi().acknowledgeAlert(alertId) }

    suspend fun resolveAlert(alertId: String): AlertDto =
        unwrap { currentApi().updateAlertStatus(alertId, UpdateAlertStatusRequest("RESOLVED")) }

    suspend fun listDevices(houseId: String? = null): List<DeviceDto> =
        unwrap { currentApi().listDevices(houseId = houseId) }.content

    suspend fun getControlMode(houseId: String): ControlModeDto =
        unwrap { currentApi().getControlMode(houseId) }

    suspend fun listControlPolicies(houseId: String): List<ControlPolicyDto> =
        unwrap { currentApi().listControlPolicies(houseId) }

    suspend fun updateControlMode(
        houseId: String,
        mode: String,
        policyId: String? = null,
        enabled: Boolean = true,
    ): ControlModeDto = unwrap {
        currentApi().updateControlMode(
            houseId = houseId,
            request = UpdateControlModeRequest(
                mode = mode,
                policyId = policyId,
                enabled = enabled,
            ),
        )
    }

    suspend fun listRecommendations(houseId: String): List<ControlDecisionDto> =
        unwrap { currentApi().listRecommendations(houseId) }

    suspend fun acceptRecommendation(recommendationId: String): RecommendationDecisionDto =
        unwrap { currentApi().acceptRecommendation(recommendationId) }

    suspend fun rejectRecommendation(
        recommendationId: String,
        reason: String = "Từ chối từ ứng dụng Android",
    ): RecommendationDecisionDto =
        unwrap { currentApi().rejectRecommendation(recommendationId, mapOf("reason" to reason)) }

    suspend fun sendDeviceCommand(
        deviceId: String,
        commandType: String,
        desiredState: JsonObject = JsonObject(emptyMap()),
    ): CommandCreatedDto {
        val idemKey = "android-${UUID.randomUUID().toString().take(12)}"
        return unwrap {
            currentApi().createDeviceCommand(
                deviceId = deviceId,
                idempotencyKey = idemKey,
                request = CreateDeviceCommandRequest(
                    commandType = commandType,
                    desiredState = desiredState,
                    sourceMode = "MANUAL",
                    idempotencyKey = idemKey,
                ),
            )
        }
    }

    suspend fun sendFanCommand(deviceId: String, commandType: String, speed: Int? = null): CommandCreatedDto {
        val desired = when (commandType.uppercase()) {
            "SET_SPEED" -> buildJsonObject {
                put("power", "ON")
                if (speed != null) {
                    put("speed", speed.coerceIn(0, 100))
                    put("speedPercent", speed.coerceIn(0, 100))
                }
            }
            "TURN_ON" -> buildJsonObject { put("power", "ON") }
            "TURN_OFF" -> buildJsonObject { put("power", "OFF") }
            else -> JsonObject(emptyMap())
        }
        return sendDeviceCommand(deviceId, commandType, desired)
    }

    suspend fun sendHeaterCommand(deviceId: String, commandType: String, targetC: Int? = null): CommandCreatedDto {
        val desired = when (commandType.uppercase()) {
            "SET_TARGET" -> buildJsonObject {
                put("power", "ON")
                if (targetC != null) {
                    put("targetC", targetC)
                }
            }
            "TURN_ON" -> buildJsonObject { put("power", "ON") }
            "TURN_OFF" -> buildJsonObject { put("power", "OFF") }
            else -> JsonObject(emptyMap())
        }
        return sendDeviceCommand(deviceId, commandType, desired)
    }

    suspend fun listDeviceCommands(deviceId: String, size: Int = 20): List<DeviceCommandDetailDto> =
        unwrap { currentApi().listDeviceCommands(deviceId, size = size) }.content

    suspend fun listMedia(houseId: String? = null): List<MediaFileDto> =
        unwrap { currentApi().listMedia(houseId = houseId) }.content

    suspend fun uploadMediaBytes(
        bytes: ByteArray,
        filename: String,
        mimeType: String,
        houseId: String?,
    ): MediaFileDto {
        val requestBody = bytes.toRequestBody(mimeType.toMediaTypeOrNull())
        val part = MultipartBody.Part.createFormData("file", filename, requestBody)
        return unwrap {
            currentApi().uploadMedia(
                file = part,
                houseId = houseId,
                sourceType = "USER_UPLOAD",
            )
        }
    }

    suspend fun createVisionJob(
        mediaId: String,
        taskType: String = "DETECTION",
        modelName: String = "chicken_yolov11s_finetuned",
    ): AnalysisJobCreatedDto = unwrap {
        currentApi().createAnalysisJob(
            mediaId = mediaId,
            request = CreateAnalysisJobRequest(
                taskType = taskType,
                modelName = modelName,
                parameters = buildJsonObject {
                    put("confidenceThreshold", 0.25)
                },
            ),
        )
    }

    suspend fun getAnalysisJob(jobId: String): AnalysisJobDto =
        unwrap { currentApi().getAnalysisJob(jobId) }

    suspend fun getAnalysisResult(jobId: String): AnalysisResultDto =
        unwrap { currentApi().getAnalysisResult(jobId) }

    suspend fun evaluateHouseRisk(houseId: String): RiskEvaluationDto =
        unwrap { currentApi().evaluateHouseRisk(RiskEvaluationRequest(houseId)) }

    suspend fun forecastEnvironment(houseId: String, metric: String, horizonMinutes: Int = 60) =
        unwrap { currentApi().forecastEnvironment(vn.edu.smartpoultry.android.data.model.ForecastRequest(houseId, metric, horizonMinutes)) }

    suspend fun analyzeAnomaly(houseId: String, metric: String, sensitivity: Double = 2.0) =
        unwrap { currentApi().analyzeAnomaly(vn.edu.smartpoultry.android.data.model.AnomalyRequest(houseId, metric, sensitivity)) }

    fun isAdmin(): Boolean = sessionStore.roles.contains("ADMIN")

    suspend fun listFarms() = unwrap { currentApi().listFarms() }.content

    suspend fun createFarm(code: String, name: String, address: String?) =
        unwrap { currentApi().createFarm(vn.edu.smartpoultry.android.data.model.CreateFarmRequest(code, name, address)) }

    suspend fun createHouse(farmId: String, code: String, name: String, capacity: Int) =
        unwrap { currentApi().createHouse(vn.edu.smartpoultry.android.data.model.CreateHouseRequest(farmId, code, name, capacity)) }

    suspend fun upsertHouseThresholds(
        houseId: String,
        thresholds: List<vn.edu.smartpoultry.android.data.model.UpsertHouseThresholdRequest>,
    ) = unwrap { currentApi().upsertHouseThresholds(houseId, thresholds) }

    suspend fun registerDevice(houseId: String, deviceCode: String, deviceType: String, protocol: String) =
        unwrap { currentApi().registerDevice(vn.edu.smartpoultry.android.data.model.RegisterDeviceRequest(houseId, deviceCode, deviceType, protocol)) }

    suspend fun createControlPolicy(houseId: String, name: String, config: JsonObject, safetyBounds: JsonObject, active: Boolean = true) =
        unwrap { currentApi().createControlPolicy(houseId, vn.edu.smartpoultry.android.data.model.UpsertControlPolicyRequest(name, config, safetyBounds, active)) }

    suspend fun listFlocks(houseId: String? = null, status: String? = null) =
        unwrap { currentApi().listFlocks(houseId = houseId, status = status) }.content

    suspend fun createFlock(request: vn.edu.smartpoultry.android.data.model.CreateFlockRequest) =
        unwrap { currentApi().createFlock(request) }

    suspend fun completeFlock(flockId: String) = unwrap { currentApi().completeFlock(flockId) }

    suspend fun listFlockDailyRecords(flockId: String) = unwrap { currentApi().listFlockDailyRecords(flockId) }

    suspend fun addFlockDailyRecord(flockId: String, request: vn.edu.smartpoultry.android.data.model.CreateFlockDailyRecordRequest) =
        unwrap { currentApi().addFlockDailyRecord(flockId, request) }

    suspend fun listFlockEvents(flockId: String) = unwrap { currentApi().listFlockEvents(flockId) }

    suspend fun addFlockEvent(flockId: String, request: vn.edu.smartpoultry.android.data.model.CreateFlockEventRequest) =
        unwrap { currentApi().addFlockEvent(flockId, request) }

    suspend fun listFeedTypes() = unwrap { currentApi().listFeedTypes() }

    suspend fun listFeedRecords(flockId: String) = unwrap { currentApi().listFeedRecords(flockId) }

    suspend fun addFeedRecord(flockId: String, request: vn.edu.smartpoultry.android.data.model.CreateFeedRecordRequest) =
        unwrap { currentApi().addFeedRecord(flockId, request) }

    suspend fun listWaterRecords(flockId: String) = unwrap { currentApi().listWaterRecords(flockId) }

    suspend fun addWaterRecord(flockId: String, request: vn.edu.smartpoultry.android.data.model.CreateWaterRecordRequest) =
        unwrap { currentApi().addWaterRecord(flockId, request) }

    suspend fun listCareSchedules(flockId: String) = unwrap { currentApi().listCareSchedules(flockId) }

    suspend fun createCareSchedule(flockId: String, request: vn.edu.smartpoultry.android.data.model.CreateCareScheduleRequest) =
        unwrap { currentApi().createCareSchedule(flockId, request) }

    suspend fun completeCareSchedule(scheduleId: String, request: vn.edu.smartpoultry.android.data.model.CompleteCareScheduleRequest) =
        unwrap { currentApi().completeCareSchedule(scheduleId, request) }

    suspend fun listVaccinations(flockId: String) = unwrap { currentApi().listVaccinations(flockId) }

    suspend fun addVaccination(flockId: String, request: vn.edu.smartpoultry.android.data.model.CreateVaccinationRequest) =
        unwrap { currentApi().addVaccination(flockId, request) }

    suspend fun listKnowledgeArticles(category: String? = null, q: String? = null) =
        unwrap { currentApi().listKnowledgeArticles(category = category, q = q) }.content

    suspend fun getEnvironmentReport(houseId: String, from: String? = null, to: String? = null) =
        unwrap { currentApi().getEnvironmentReport(houseId, from, to) }

    suspend fun getFlockReport(flockId: String) = unwrap { currentApi().getFlockReport(flockId) }

    suspend fun getControlHistory(houseId: String? = null) = unwrap { currentApi().getControlHistory(houseId) }

    suspend fun getCurrentProfile() = unwrap { currentApi().getCurrentProfile() }

    suspend fun updateMyProfile(email: String?, fullName: String?, phone: String?) =
        unwrap { currentApi().updateMyProfile(vn.edu.smartpoultry.android.data.model.UpdateOwnProfileRequest(email, fullName, phone)) }

    suspend fun listAdminUsers() = unwrap { currentApi().listAdminUsers() }.content

    suspend fun updateAdminUserStatus(userId: String, isActive: Boolean?, isLocked: Boolean?) =
        unwrap { currentApi().updateAdminUserStatus(userId, vn.edu.smartpoultry.android.data.model.UpdateUserStatusRequest(isActive, isLocked)) }

    suspend fun listAuditLogs() = unwrap { currentApi().listAuditLogs() }.content

    private suspend fun <T> unwrap(call: suspend () -> ApiResponse<T>): T {
        try {
            val response = call()
            if (response.success && response.data != null) {
                return response.data
            }
            val err = response.error
            throw ApiException(err?.code ?: "API_ERROR", err?.message ?: "Yêu cầu thất bại")
        } catch (ex: ApiException) {
            throw ex
        } catch (ex: HttpException) {
            val raw = ex.response()?.errorBody()?.string()
            val parsed = raw?.let {
                runCatching { ApiClientFactory.json.decodeFromString<ApiResponse<Unit>>(it) }.getOrNull()
            }
            val code = parsed?.error?.code ?: "HTTP_${ex.code()}"
            val msg = parsed?.error?.message ?: "Yêu cầu thất bại (HTTP ${ex.code()})"
            throw ApiException(code, msg)
        } catch (ex: Exception) {
            throw ApiException("NETWORK_ERROR", ex.localizedMessage ?: "Không thể kết nối máy chủ Backend")
        }
    }
}
