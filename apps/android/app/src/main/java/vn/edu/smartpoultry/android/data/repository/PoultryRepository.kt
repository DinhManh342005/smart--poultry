package vn.edu.smartpoultry.android.data.repository

import okhttp3.OkHttpClient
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
import vn.edu.smartpoultry.android.data.model.CreateAnalysisJobRequest
import vn.edu.smartpoultry.android.data.model.CreateDeviceCommandRequest
import vn.edu.smartpoultry.android.data.model.DashboardSummaryDto
import vn.edu.smartpoultry.android.data.model.DeviceCommandDetailDto
import vn.edu.smartpoultry.android.data.model.DeviceDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.LatestHouseSensorsDto
import vn.edu.smartpoultry.android.data.model.LoginRequest
import vn.edu.smartpoultry.android.data.model.MediaFileDto
import vn.edu.smartpoultry.android.data.model.UpdateAlertStatusRequest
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

    suspend fun listRecommendations(houseId: String): List<ControlDecisionDto> =
        unwrap { currentApi().listRecommendations(houseId) }

    suspend fun acceptRecommendation(recommendationId: String) {
        unwrap { currentApi().acceptRecommendation(recommendationId) }
    }

    suspend fun rejectRecommendation(recommendationId: String, reason: String = "Từ chối từ ứng dụng Android") {
        unwrap { currentApi().rejectRecommendation(recommendationId, mapOf("reason" to reason)) }
    }

    suspend fun sendFanCommand(deviceId: String, commandType: String, speed: Int? = null): CommandCreatedDto {
        val idemKey = "android-${UUID.randomUUID().toString().take(12)}"
        val desired = if (commandType == "SET_SPEED" && speed != null) mapOf("speed" to speed) else emptyMap()
        return unwrap {
            currentApi().createDeviceCommand(
                deviceId = deviceId,
                idempotencyKey = idemKey,
                request = CreateDeviceCommandRequest(
                    commandType = commandType,
                    desiredState = desired,
                    sourceMode = "MANUAL",
                    idempotencyKey = idemKey,
                ),
            )
        }
    }

    suspend fun listDeviceCommands(deviceId: String): List<DeviceCommandDetailDto> =
        unwrap { currentApi().listDeviceCommands(deviceId) }.content

    suspend fun listMedia(houseId: String? = null): List<MediaFileDto> =
        unwrap { currentApi().listMedia(houseId = houseId) }.content

    suspend fun createVisionJob(mediaId: String): AnalysisJobCreatedDto =
        unwrap { currentApi().createAnalysisJob(mediaId, CreateAnalysisJobRequest("DETECTION")) }

    suspend fun getAnalysisJob(jobId: String): AnalysisJobDto =
        unwrap { currentApi().getAnalysisJob(jobId) }

    suspend fun getAnalysisResult(jobId: String): AnalysisResultDto =
        unwrap { currentApi().getAnalysisResult(jobId) }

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
