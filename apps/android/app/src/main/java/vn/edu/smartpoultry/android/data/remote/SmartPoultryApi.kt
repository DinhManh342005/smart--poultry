package vn.edu.smartpoultry.android.data.remote

import okhttp3.MultipartBody
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Part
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
import vn.edu.smartpoultry.android.data.model.LoginResponseData
import vn.edu.smartpoultry.android.data.model.MediaFileDto
import vn.edu.smartpoultry.android.data.model.PageResponse
import vn.edu.smartpoultry.android.data.model.RecommendationDecisionDto
import vn.edu.smartpoultry.android.data.model.RiskEvaluationDto
import vn.edu.smartpoultry.android.data.model.RiskEvaluationRequest
import vn.edu.smartpoultry.android.data.model.UpdateAlertStatusRequest
import vn.edu.smartpoultry.android.data.model.UpdateControlModeRequest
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

    @GET("houses/{houseId}/thresholds")
    suspend fun getHouseThresholds(@Path("houseId") houseId: String): ApiResponse<List<HouseThresholdDto>>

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
        @Query("size") size: Int = 100,
    ): ApiResponse<PageResponse<DeviceDto>>

    @GET("houses/{houseId}/control-mode")
    suspend fun getControlMode(@Path("houseId") houseId: String): ApiResponse<ControlModeDto>

    @PUT("houses/{houseId}/control-mode")
    suspend fun updateControlMode(
        @Path("houseId") houseId: String,
        @Body request: UpdateControlModeRequest,
    ): ApiResponse<ControlModeDto>

    @GET("houses/{houseId}/control-policies")
    suspend fun listControlPolicies(@Path("houseId") houseId: String): ApiResponse<List<ControlPolicyDto>>

    @GET("houses/{houseId}/recommendations")
    suspend fun listRecommendations(
        @Path("houseId") houseId: String,
        @Query("limit") limit: Int = 20,
    ): ApiResponse<List<ControlDecisionDto>>

    @POST("recommendations/{recommendationId}/accept")
    suspend fun acceptRecommendation(
        @Path("recommendationId") recommendationId: String,
        @Body body: Map<String, String> = emptyMap(),
    ): ApiResponse<RecommendationDecisionDto>

    @POST("recommendations/{recommendationId}/reject")
    suspend fun rejectRecommendation(
        @Path("recommendationId") recommendationId: String,
        @Body body: Map<String, String> = emptyMap(),
    ): ApiResponse<RecommendationDecisionDto>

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

    @Multipart
    @POST("media")
    suspend fun uploadMedia(
        @Part file: MultipartBody.Part,
        @Query("houseId") houseId: String? = null,
        @Query("sourceType") sourceType: String? = "USER_UPLOAD",
    ): ApiResponse<MediaFileDto>

    @POST("media/{mediaId}/analysis-jobs")
    suspend fun createAnalysisJob(
        @Path("mediaId") mediaId: String,
        @Body request: CreateAnalysisJobRequest = CreateAnalysisJobRequest(),
    ): ApiResponse<AnalysisJobCreatedDto>

    @GET("analysis-jobs/{jobId}")
    suspend fun getAnalysisJob(@Path("jobId") jobId: String): ApiResponse<AnalysisJobDto>

    @GET("analysis-jobs/{jobId}/result")
    suspend fun getAnalysisResult(@Path("jobId") jobId: String): ApiResponse<AnalysisResultDto>

    @POST("ai/risk-evaluation")
    suspend fun evaluateHouseRisk(@Body request: RiskEvaluationRequest): ApiResponse<RiskEvaluationDto>

    @POST("ai/forecast")
    suspend fun forecastEnvironment(@Body request: vn.edu.smartpoultry.android.data.model.ForecastRequest): ApiResponse<vn.edu.smartpoultry.android.data.model.ForecastDto>

    @POST("ai/anomaly-analysis")
    suspend fun analyzeAnomaly(@Body request: vn.edu.smartpoultry.android.data.model.AnomalyRequest): ApiResponse<vn.edu.smartpoultry.android.data.model.AnomalyDto>

    // Farms & Houses & Thresholds & Devices
    @GET("farms")
    suspend fun listFarms(
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 50,
    ): ApiResponse<PageResponse<vn.edu.smartpoultry.android.data.model.FarmDto>>

    @POST("farms")
    suspend fun createFarm(@Body request: vn.edu.smartpoultry.android.data.model.CreateFarmRequest): ApiResponse<vn.edu.smartpoultry.android.data.model.FarmDto>

    @POST("houses")
    suspend fun createHouse(@Body request: vn.edu.smartpoultry.android.data.model.CreateHouseRequest): ApiResponse<HouseDto>

    @PUT("houses/{houseId}/thresholds")
    suspend fun upsertHouseThresholds(
        @Path("houseId") houseId: String,
        @Body thresholds: List<vn.edu.smartpoultry.android.data.model.UpsertHouseThresholdRequest>,
    ): ApiResponse<List<HouseThresholdDto>>

    @POST("devices")
    suspend fun registerDevice(@Body request: vn.edu.smartpoultry.android.data.model.RegisterDeviceRequest): ApiResponse<DeviceDto>

    @POST("houses/{houseId}/control-policies")
    suspend fun createControlPolicy(
        @Path("houseId") houseId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.UpsertControlPolicyRequest,
    ): ApiResponse<ControlPolicyDto>

    // Flocks
    @GET("flocks")
    suspend fun listFlocks(
        @Query("houseId") houseId: String? = null,
        @Query("status") status: String? = null,
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 100,
    ): ApiResponse<PageResponse<vn.edu.smartpoultry.android.data.model.FlockDto>>

    @POST("flocks")
    suspend fun createFlock(@Body request: vn.edu.smartpoultry.android.data.model.CreateFlockRequest): ApiResponse<vn.edu.smartpoultry.android.data.model.FlockDto>

    @POST("flocks/{flockId}/complete")
    suspend fun completeFlock(@Path("flockId") flockId: String): ApiResponse<vn.edu.smartpoultry.android.data.model.FlockDto>

    @GET("flocks/{flockId}/daily-records")
    suspend fun listFlockDailyRecords(@Path("flockId") flockId: String): ApiResponse<List<vn.edu.smartpoultry.android.data.model.FlockDailyRecordDto>>

    @POST("flocks/{flockId}/daily-records")
    suspend fun addFlockDailyRecord(
        @Path("flockId") flockId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.CreateFlockDailyRecordRequest,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.FlockDailyRecordDto>

    @GET("flocks/{flockId}/events")
    suspend fun listFlockEvents(@Path("flockId") flockId: String): ApiResponse<List<vn.edu.smartpoultry.android.data.model.FlockEventDto>>

    @POST("flocks/{flockId}/events")
    suspend fun addFlockEvent(
        @Path("flockId") flockId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.CreateFlockEventRequest,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.FlockEventDto>

    // Care & Knowledge
    @GET("feed-types")
    suspend fun listFeedTypes(@Query("activeOnly") activeOnly: Boolean = true): ApiResponse<List<vn.edu.smartpoultry.android.data.model.FeedTypeDto>>

    @GET("flocks/{flockId}/feed-records")
    suspend fun listFeedRecords(@Path("flockId") flockId: String): ApiResponse<List<vn.edu.smartpoultry.android.data.model.FeedRecordDto>>

    @POST("flocks/{flockId}/feed-records")
    suspend fun addFeedRecord(
        @Path("flockId") flockId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.CreateFeedRecordRequest,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.FeedRecordDto>

    @GET("flocks/{flockId}/water-records")
    suspend fun listWaterRecords(@Path("flockId") flockId: String): ApiResponse<List<vn.edu.smartpoultry.android.data.model.WaterRecordDto>>

    @POST("flocks/{flockId}/water-records")
    suspend fun addWaterRecord(
        @Path("flockId") flockId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.CreateWaterRecordRequest,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.WaterRecordDto>

    @GET("flocks/{flockId}/care-schedules")
    suspend fun listCareSchedules(@Path("flockId") flockId: String): ApiResponse<List<vn.edu.smartpoultry.android.data.model.CareScheduleDto>>

    @POST("flocks/{flockId}/care-schedules")
    suspend fun createCareSchedule(
        @Path("flockId") flockId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.CreateCareScheduleRequest,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.CareScheduleDto>

    @POST("care-schedules/{scheduleId}/records")
    suspend fun completeCareSchedule(
        @Path("scheduleId") scheduleId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.CompleteCareScheduleRequest,
    ): ApiResponse<kotlinx.serialization.json.JsonObject>

    @GET("flocks/{flockId}/vaccinations")
    suspend fun listVaccinations(@Path("flockId") flockId: String): ApiResponse<List<vn.edu.smartpoultry.android.data.model.VaccinationDto>>

    @POST("flocks/{flockId}/vaccinations")
    suspend fun addVaccination(
        @Path("flockId") flockId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.CreateVaccinationRequest,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.VaccinationDto>

    @GET("knowledge-articles")
    suspend fun listKnowledgeArticles(
        @Query("category") category: String? = null,
        @Query("q") q: String? = null,
        @Query("publishedOnly") publishedOnly: Boolean = true,
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 50,
    ): ApiResponse<PageResponse<vn.edu.smartpoultry.android.data.model.KnowledgeArticleDto>>

    // Reports
    @GET("reports/houses/{houseId}/environment")
    suspend fun getEnvironmentReport(
        @Path("houseId") houseId: String,
        @Query("from") from: String? = null,
        @Query("to") to: String? = null,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.HouseEnvironmentReportDto>

    @GET("reports/flocks/{flockId}")
    suspend fun getFlockReport(@Path("flockId") flockId: String): ApiResponse<vn.edu.smartpoultry.android.data.model.FlockReportDto>

    @GET("reports/control-history")
    suspend fun getControlHistory(
        @Query("houseId") houseId: String? = null,
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 30,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.ControlHistoryReportDto>

    // Profile & Admin
    @retrofit2.http.PATCH("users/me")
    suspend fun updateMyProfile(@Body request: vn.edu.smartpoultry.android.data.model.UpdateOwnProfileRequest): ApiResponse<UserProfileDto>

    @GET("admin/users")
    suspend fun listAdminUsers(
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 50,
    ): ApiResponse<PageResponse<vn.edu.smartpoultry.android.data.model.AdminUserDto>>

    @retrofit2.http.PATCH("admin/users/{userId}/status")
    suspend fun updateAdminUserStatus(
        @Path("userId") userId: String,
        @Body request: vn.edu.smartpoultry.android.data.model.UpdateUserStatusRequest,
    ): ApiResponse<vn.edu.smartpoultry.android.data.model.AdminUserDto>

    @GET("admin/audit-logs")
    suspend fun listAuditLogs(
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 30,
    ): ApiResponse<PageResponse<vn.edu.smartpoultry.android.data.model.AuditLogEntryDto>>
}
