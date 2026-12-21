package vn.edu.smartpoultry.android.data.remote

import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query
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
import vn.edu.smartpoultry.android.data.model.LoginResponseData
import vn.edu.smartpoultry.android.data.model.MediaFileDto
import vn.edu.smartpoultry.android.data.model.PageResponse
import vn.edu.smartpoultry.android.data.model.UpdateAlertStatusRequest
import vn.edu.smartpoultry.android.data.model.UserProfileDto

interface SmartPoultryApi {
    @POST("auth/login")
    suspend fun login(@Body request: LoginRequest): ApiResponse<LoginResponseData>

    @GET("users/me")
    suspend fun getCurrentProfile(): ApiResponse<UserProfileDto>

    @GET("dashboard/summary")
    suspend fun getDashboardSummary(): ApiResponse<DashboardSummaryDto>

    @GET("houses")
    suspend fun listHouses(
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 50,
    ): ApiResponse<PageResponse<HouseDto>>

    @GET("houses/{houseId}/sensors/latest")
    suspend fun getLatestHouseSensors(@Path("houseId") houseId: String): ApiResponse<LatestHouseSensorsDto>

    @GET("alerts")
    suspend fun listAlerts(
        @Query("houseId") houseId: String? = null,
        @Query("status") status: String? = null,
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 30,
    ): ApiResponse<PageResponse<AlertDto>>

    @POST("alerts/{alertId}/acknowledge")
    suspend fun acknowledgeAlert(
        @Path("alertId") alertId: String,
        @Body body: Map<String, String> = emptyMap(),
    ): ApiResponse<AlertDto>

    @POST("alerts/{alertId}/status")
    suspend fun updateAlertStatus(
        @Path("alertId") alertId: String,
        @Body request: UpdateAlertStatusRequest,
    ): ApiResponse<AlertDto>

    @GET("devices")
    suspend fun listDevices(
        @Query("houseId") houseId: String? = null,
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 50,
    ): ApiResponse<PageResponse<DeviceDto>>

    @GET("houses/{houseId}/control-mode")
    suspend fun getControlMode(@Path("houseId") houseId: String): ApiResponse<ControlModeDto>

    @GET("houses/{houseId}/recommendations")
    suspend fun listRecommendations(
        @Path("houseId") houseId: String,
        @Query("limit") limit: Int = 20,
    ): ApiResponse<List<ControlDecisionDto>>

    @POST("recommendations/{recommendationId}/accept")
    suspend fun acceptRecommendation(
        @Path("recommendationId") recommendationId: String,
        @Body body: Map<String, String> = emptyMap(),
    ): ApiResponse<Map<String, String>>

    @POST("recommendations/{recommendationId}/reject")
    suspend fun rejectRecommendation(
        @Path("recommendationId") recommendationId: String,
        @Body body: Map<String, String> = emptyMap(),
    ): ApiResponse<Map<String, String>>

    @POST("devices/{deviceId}/commands")
    suspend fun createDeviceCommand(
        @Path("deviceId") deviceId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body request: CreateDeviceCommandRequest,
    ): ApiResponse<CommandCreatedDto>

    @GET("devices/{deviceId}/commands")
    suspend fun listDeviceCommands(
        @Path("deviceId") deviceId: String,
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 20,
    ): ApiResponse<PageResponse<DeviceCommandDetailDto>>

    @GET("media")
    suspend fun listMedia(
        @Query("houseId") houseId: String? = null,
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 20,
    ): ApiResponse<PageResponse<MediaFileDto>>

    @POST("media/{mediaId}/analysis-jobs")
    suspend fun createAnalysisJob(
        @Path("mediaId") mediaId: String,
        @Body request: CreateAnalysisJobRequest = CreateAnalysisJobRequest(),
    ): ApiResponse<AnalysisJobCreatedDto>

    @GET("analysis-jobs/{jobId}")
    suspend fun getAnalysisJob(@Path("jobId") jobId: String): ApiResponse<AnalysisJobDto>

    @GET("analysis-jobs/{jobId}/result")
    suspend fun getAnalysisResult(@Path("jobId") jobId: String): ApiResponse<AnalysisResultDto>
}
