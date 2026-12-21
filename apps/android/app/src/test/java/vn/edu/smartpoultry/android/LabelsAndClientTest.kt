package vn.edu.smartpoultry.android

import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.ApiResponse
import vn.edu.smartpoultry.android.data.model.DashboardSummaryDto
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
