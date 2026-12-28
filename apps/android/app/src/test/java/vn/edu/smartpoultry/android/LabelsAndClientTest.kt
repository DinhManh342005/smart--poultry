package vn.edu.smartpoultry.android

import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.ApiResponse
import vn.edu.smartpoultry.android.data.model.CreateAnalysisJobRequest
import vn.edu.smartpoultry.android.data.model.CreateDeviceCommandRequest
import vn.edu.smartpoultry.android.data.model.DashboardSummaryDto
import vn.edu.smartpoultry.android.data.model.DeviceDto
import vn.edu.smartpoultry.android.data.model.HouseThresholdDto
import vn.edu.smartpoultry.android.data.model.UpdateControlModeRequest
import vn.edu.smartpoultry.android.data.remote.ApiClientFactory
import java.util.concurrent.atomic.AtomicInteger

class LabelsAndClientTest {
    @Test
    fun labelsMatchWebVietnameseDictionary() {
        assertEquals("Nguy hiểm", Labels.alertSeverity("CRITICAL"))
        assertEquals("Cảnh báo", Labels.alertSeverity("WARNING"))
        assertEquals("Đang mở", Labels.alertStatus("OPEN"))
        assertEquals("AI hỗ trợ", Labels.controlMode("AI_ASSISTED"))
        assertEquals("Tự động", Labels.controlMode("AUTOMATIC"))
        assertEquals("Đã xác nhận", Labels.commandStatus("ACKNOWLEDGED"))
        assertEquals("Trễ", Labels.quality("STALE"))
        assertEquals("°C", Labels.metricUnit("TEMPERATURE"))
        assertEquals("Đèn sưởi", Labels.deviceType("ACTUATOR_HEATER"))
        assertEquals("Quạt", Labels.deviceType("ACTUATOR_FAN"))
        assertEquals("Cổng kết nối", Labels.deviceType("GATEWAY"))
        assertEquals("Cao", Labels.riskLevel("HIGH"))
        assertEquals("Chú ý", Labels.thresholdLevel("ATTENTION"))
    }

    @Test
    fun deviceActuatorHelpersMatchWeb() {
        val gateway = DeviceDto(id = "d1", deviceCode = "ESP32_POULTRY_01", deviceType = "GATEWAY")
        val fan = DeviceDto(id = "d2", deviceCode = "FAN_01", deviceType = "ACTUATOR_FAN")
        val heater = DeviceDto(id = "d3", deviceCode = "HEATER_01", deviceType = "ACTUATOR_HEATER")
        val sensor = DeviceDto(id = "d4", deviceCode = "DHT_01", deviceType = "SENSOR_TEMP_HUM")

        assertTrue(gateway.isControllable() && gateway.isFan() && !gateway.isHeater())
        assertTrue(fan.isControllable() && fan.isFan() && !fan.isHeater())
        assertTrue(heater.isControllable() && heater.isHeater() && !heater.isFan())
        assertFalse(sensor.isControllable())
    }

    @Test
    fun houseThresholdClassifiesNormalAttentionCritical() {
        val tempThreshold = HouseThresholdDto(
            id = "t1",
            houseId = "h1",
            metric = "TEMPERATURE",
            minNormal = JsonPrimitive("22.0"),
            maxNormal = JsonPrimitive("28.0"),
            minAttention = JsonPrimitive("18.0"),
            maxAttention = JsonPrimitive("31.0"),
        )
        assertEquals("NORMAL", tempThreshold.classify(25.5))
        assertEquals("ATTENTION", tempThreshold.classify(29.8))
        assertEquals("CRITICAL", tempThreshold.classify(34.0))
    }

    @Test
    fun apiResponseHandlesNonNullOmittedFields() {
        val raw = """
            {
              "success": true,
              "data": {
                "counts": {
                  "totalFarms": 1,
                  "totalHouses": 2,
                  "activeFlocks": 1,
                  "onlineDevices": 1,
                  "openAlerts": 0
                },
                "houses": [
                  { "id": "h-1", "farmId": "f-1", "code": "HOUSE_01", "name": "Chuong 01", "capacity": 2000 }
                ]
              }
            }
        """.trimIndent()
        val parsed = ApiClientFactory.json.decodeFromString<ApiResponse<DashboardSummaryDto>>(raw)
        assertTrue(parsed.success)
        assertEquals(2L, parsed.data?.counts?.totalHouses)
        assertEquals("HOUSE_01", parsed.data?.houses?.firstOrNull()?.code)
        assertEquals(null, parsed.error)
    }

    @Test
    fun controlModeAndHeaterAndYoloPayloadsMatchBackendContract() = runTest {
        val server = MockWebServer()
        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """{"success":true,"data":{"houseId":"h1","mode":"AUTOMATIC","enabled":true}}""",
            ),
        )
        server.enqueue(
            MockResponse().setResponseCode(201).setBody(
                """{"success":true,"data":{"commandId":"c1","status":"PENDING"}}""",
            ),
        )
        server.enqueue(
            MockResponse().setResponseCode(201).setBody(
                """{"success":true,"data":{"jobId":"j1","status":"QUEUED","taskType":"DETECTION"}}""",
            ),
        )
        server.start()
        try {
            val client = ApiClientFactory.buildOkHttpClient(tokenProvider = { "valid-jwt" }, onUnauthorized = {})
            val api = ApiClientFactory.buildApi(server.url("/api/v1/").toString(), client)

            val modeResp = api.updateControlMode("h1", UpdateControlModeRequest(mode = "AUTOMATIC", enabled = true))
            assertEquals("AUTOMATIC", modeResp.data?.mode)
            val modeReq = server.takeRequest()
            assertEquals("PUT", modeReq.method)
            assertTrue(modeReq.path!!.endsWith("/houses/h1/control-mode"))

            val heaterResp = api.createDeviceCommand(
                deviceId = "heater-1",
                idempotencyKey = "idem-1",
                request = CreateDeviceCommandRequest(
                    commandType = "SET_TARGET",
                    desiredState = buildJsonObject {
                        put("power", "ON")
                        put("targetC", 30)
                    },
                    sourceMode = "MANUAL",
                ),
            )
            assertEquals("c1", heaterResp.data?.commandId)
            val heaterReq = server.takeRequest()
            val heaterBody = heaterReq.body.readUtf8()
            assertTrue(heaterBody.contains("\"commandType\":\"SET_TARGET\""))
            assertTrue(heaterBody.contains("\"power\":\"ON\""))
            assertTrue(heaterBody.contains("\"targetC\":30"))

            val yoloResp = api.createAnalysisJob("media-1", CreateAnalysisJobRequest())
            assertEquals("j1", yoloResp.data?.jobId)
            val yoloReq = server.takeRequest()
            assertTrue(yoloReq.body.readUtf8().contains("chicken_yolov11s_finetuned"))
        } finally {
            server.shutdown()
        }
    }

    @Test
    fun unauthorized401TriggersAutoLogoutOnce() = runTest {
        val server = MockWebServer()
        server.enqueue(MockResponse().setResponseCode(401).setBody("""{"success":false,"error":{"code":"UNAUTHENTICATED","message":"Expired"}}"""))
        server.enqueue(MockResponse().setResponseCode(401).setBody("""{"success":false,"error":{"code":"UNAUTHENTICATED","message":"Expired"}}"""))
        server.start()
        try {
            val logoutCount = AtomicInteger(0)
            val client = ApiClientFactory.buildOkHttpClient(
                tokenProvider = { "expired-jwt-token" },
                onUnauthorized = { logoutCount.incrementAndGet() },
            )
            val api = ApiClientFactory.buildApi(server.url("/api/v1/").toString(), client)

            runCatching { api.listHouses() }
            runCatching { api.listHouses() }

            val req1 = server.takeRequest()
            assertEquals("Bearer expired-jwt-token", req1.getHeader("Authorization"))
            assertEquals("true", req1.getHeader("ngrok-skip-browser-warning"))
            assertEquals(1, logoutCount.get())
            assertFalse(logoutCount.get() > 1)
        } finally {
            server.shutdown()
        }
    }
}
