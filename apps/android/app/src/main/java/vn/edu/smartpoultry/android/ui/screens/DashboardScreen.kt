package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Agriculture
import androidx.compose.material.icons.rounded.HomeWork
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Sensors
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.DashboardSummaryDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.HouseEnvironmentReportDto
import vn.edu.smartpoultry.android.data.model.SensorReadingDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.EnvironmentLineChart
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.GradientKpiCard
import vn.edu.smartpoultry.android.ui.components.KpiGradientStyle
import vn.edu.smartpoultry.android.ui.components.RiskGaugeArc
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.components.TabularValueText
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.Locale

private const val DASHBOARD_AUTO_REFRESH_MS = 7_000L

@Composable
fun DashboardScreen(
    repository: PoultryRepository,
    onOpenHouseIot: (String) -> Unit,
    onOpenHouseControl: (String) -> Unit,
    onOpenFarms: () -> Unit = {},
    onOpenFlocks: () -> Unit = {},
    onOpenAlerts: () -> Unit = {},
    onOpenAiInsights: () -> Unit = {},
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()

    var summary by remember { mutableStateOf<DashboardSummaryDto?>(null) }
    var visibleHouses by remember { mutableStateOf<List<HouseDto>>(emptyList()) }
    var envReport by remember { mutableStateOf<HouseEnvironmentReportDto?>(null) }
    var chartMetric by remember { mutableStateOf("TEMPERATURE") }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    suspend fun fetchDashboard(silent: Boolean) {
        if (!silent) {
            loading = true
            error = null
        }
        try {
            val dash = repository.getDashboardSummary()
            val houses = repository.filterVisibleHouses(dash.houses)
            summary = dash
            visibleHouses = houses
            val firstHouseId = houses.firstOrNull()?.id
            if (firstHouseId != null) {
                val to = Instant.now().toString()
                val from = Instant.now().minus(24, ChronoUnit.HOURS).toString()
                runCatching { repository.getEnvironmentReport(firstHouseId, from, to) }
                    .onSuccess { envReport = it }
            }
            if (!silent) error = null
        } catch (ex: Exception) {
            if (!silent) {
                error = ex.message ?: "Không tải được tổng quan trang trại"
            }
        } finally {
            if (!silent) loading = false
        }
    }

    LaunchedEffect(Unit) {
        fetchDashboard(silent = false)
        while (true) {
            delay(DASHBOARD_AUTO_REFRESH_MS)
            fetchDashboard(silent = true)
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        text = "Tổng quan trang trại",
                        color = glass.textPrimary,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "${summary?.farms?.firstOrNull()?.name ?: "Smart Poultry"} · Tự làm mới 7s",
                        color = glass.textMuted,
                        fontSize = 12.sp,
                    )
                }
                IconButton(onClick = { scope.launch { fetchDashboard(silent = false) } }) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                }
            }
        }

        if (loading && summary == null) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        CircularProgressIndicator(strokeWidth = 2.dp)
                        Text("Đang tải dữ liệu trang trại…", color = glass.textMuted)
                    }
                }
            }
        }

        if (!error.isNullOrBlank()) {
            item {
                StatusBadge(text = error!!, tone = BadgeTone.CRITICAL, modifier = Modifier.fillMaxWidth())
            }
        }

        summary?.let { dash ->
            // Row 1: 4 Vibrant Gradient KPI Cards matching Web DashboardPage
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        GradientKpiCard(
                            label = "Khu vực chuồng",
                            value = visibleHouses.size.toString(),
                            subtitle = "${dash.counts.totalFarms} trang trại",
                            icon = Icons.Rounded.HomeWork,
                            style = KpiGradientStyle.PRIMARY,
                            onClick = onOpenFarms,
                            modifier = Modifier.weight(1f),
                        )
                        GradientKpiCard(
                            label = "Lứa nuôi hoạt động",
                            value = dash.counts.activeFlocks.toString(),
                            subtitle = "Đang theo dõi đàn",
                            icon = Icons.Rounded.Agriculture,
                            style = KpiGradientStyle.COLD,
                            onClick = onOpenFlocks,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        GradientKpiCard(
                            label = "Cảnh báo đang mở",
                            value = dash.counts.openAlerts.toString(),
                            subtitle = if (dash.counts.openAlerts > 0) "Cần kiểm tra" else "Trong ngưỡng an toàn",
                            icon = Icons.Rounded.NotificationsActive,
                            style = if (dash.counts.openAlerts > 0) KpiGradientStyle.CRITICAL else KpiGradientStyle.NORMAL,
                            onClick = onOpenAlerts,
                            modifier = Modifier.weight(1f),
                        )
                        GradientKpiCard(
                            label = "Thiết bị trực tuyến",
                            value = dash.counts.onlineDevices.toString(),
                            subtitle = "Cảm biến & điều khiển",
                            icon = Icons.Rounded.Sensors,
                            style = KpiGradientStyle.NORMAL,
                            onClick = { visibleHouses.firstOrNull()?.let { onOpenHouseIot(it.id) } },
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }

            // Row 2: Environment Trend Chart + AI Risk Gauge
            item {
                val metricSummary = envReport?.metrics?.firstOrNull {
                    it.metric.equals(chartMetric, ignoreCase = true)
                }
                val seriesValues = metricSummary?.series?.map { it.value } ?: emptyList()
                val chartColor = when (chartMetric) {
                    "HUMIDITY" -> glass.cold
                    "NH3", "AIR_QUALITY" -> glass.normal
                    else -> glass.critical
                }
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Xu hướng môi trường 24h", color = glass.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(
                                text = envReport?.house?.name ?: visibleHouses.firstOrNull()?.name ?: "Chuồng chính",
                                color = glass.textMuted,
                                fontSize = 11.sp,
                            )
                        }
                        StatusBadge(text = "${seriesValues.size} mẫu", tone = BadgeTone.NEUTRAL)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("TEMPERATURE" to "Nhiệt độ", "HUMIDITY" to "Độ ẩm", "AIR_QUALITY" to "Không khí").forEach { (code, lbl) ->
                            FilterChip(
                                selected = chartMetric == code,
                                onClick = { chartMetric = code },
                                label = { Text(lbl, fontSize = 11.sp) },
                            )
                        }
                    }
                    EnvironmentLineChart(
                        values = seriesValues,
                        lineColor = chartColor,
                        unit = Labels.metricUnit(chartMetric),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(130.dp),
                    )
                }
            }

            item {
                val criticalCount = dash.openAlerts.count { it.severity.equals("CRITICAL", ignoreCase = true) }
                val warningCount = dash.openAlerts.count { it.severity.equals("WARNING", ignoreCase = true) }
                val computedRisk = (15 + criticalCount * 35 + warningCount * 15).coerceIn(5, 98)
                val riskLabel = when {
                    computedRisk >= 70 -> "Rủi ro cao"
                    computedRisk >= 40 -> "Cần chú ý"
                    else -> "An toàn"
                }
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Chỉ số rủi ro AI", color = glass.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(
                                text = "Tổng hợp từ cảnh báo mở ($criticalCount nguy hiểm, $warningCount cảnh báo) và dữ liệu cảm biến.",
                                color = glass.textMuted,
                                fontSize = 12.sp,
                            )
                            TextButton(onClick = onOpenAiInsights) {
                                Text("Mở AI Insights & Dự báo →", color = glass.primaryText)
                            }
                        }
                        RiskGaugeArc(
                            score = computedRisk,
                            label = riskLabel,
                            modifier = Modifier.size(116.dp),
                        )
                    }
                }
            }

            // Row 3: Houses overview
            item {
                Text(
                    text = "Sơ đồ chuồng & cảm biến (${visibleHouses.size})",
                    color = glass.textPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }

            if (visibleHouses.isEmpty()) {
                item {
                    GlassCard(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = if (repository.isStaffOnly()) {
                                "Tài khoản chưa được phân công chuồng nào."
                            } else {
                                "Chưa có chuồng nào trong hệ thống."
                            },
                            color = glass.textMuted,
                        )
                    }
                }
            } else {
                items(visibleHouses, key = { it.id }) { house ->
                    val houseSensors = dash.latestSensors.filter { it.houseId == house.id }
                    val houseAlerts = dash.openAlerts.count { it.houseId == house.id }
                    HouseSummaryCard(
                        house = house,
                        sensors = houseSensors,
                        openAlerts = houseAlerts,
                        canControl = repository.canControlDevices(),
                        onOpenIot = { onOpenHouseIot(house.id) },
                        onOpenControl = { onOpenHouseControl(house.id) },
                    )
                }
            }

            // Row 4: Recent Open Alerts
            if (dash.openAlerts.isNotEmpty()) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Cảnh báo gần đây (${dash.openAlerts.size})",
                            color = glass.textPrimary,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        TextButton(onClick = onOpenAlerts) {
                            Text("Xem tất cả", color = glass.primaryText)
                        }
                    }
                }
                items(dash.openAlerts.take(3), key = { it.id }) { alert ->
                    val tone = when (alert.severity.uppercase()) {
                        "CRITICAL" -> BadgeTone.CRITICAL
                        "WARNING" -> BadgeTone.WARNING
                        else -> BadgeTone.COLD
                    }
                    GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(alert.title, color = glass.textPrimary, fontWeight = FontWeight.Medium, fontSize = 13.sp, modifier = Modifier.weight(1f))
                            StatusBadge(text = Labels.alertSeverity(alert.severity), tone = tone)
                        }
                        if (!alert.description.isNullOrBlank()) {
                            Text(alert.description, color = glass.textMuted, fontSize = 11.sp, maxLines = 2)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun HouseSummaryCard(
    house: HouseDto,
    sensors: List<SensorReadingDto>,
    openAlerts: Int,
    canControl: Boolean,
    onOpenIot: () -> Unit,
    onOpenControl: () -> Unit,
) {
    val glass = LocalGlassColors.current
    val groupedByZone = sensors.groupBy { it.zoneId?.takeIf { z -> z.isNotBlank() } ?: "CHUNG" }

    GlassCard(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column {
                Text(
                    text = "${house.code} · ${house.name}",
                    color = glass.textPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = "Sức chứa ${house.capacity} con",
                    color = glass.textMuted,
                    fontSize = 12.sp,
                )
            }
            StatusBadge(
                text = if (openAlerts > 0) "$openAlerts cảnh báo" else "Bình thường",
                tone = if (openAlerts > 0) BadgeTone.CRITICAL else BadgeTone.NORMAL,
            )
        }

        if (groupedByZone.isEmpty()) {
            Text("Chưa có dữ liệu cảm biến gần đây", color = glass.textMuted, fontSize = 12.sp)
        } else {
            groupedByZone.forEach { (zone, zoneReadings) ->
                GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "Khu vực $zone",
                        color = glass.primaryText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        val temp = zoneReadings.firstOrNull { it.metric == "TEMPERATURE" }
                        val hum = zoneReadings.firstOrNull { it.metric == "HUMIDITY" }
                        val nh3 = zoneReadings.firstOrNull { it.metric == "NH3" || it.metric == "AIR_QUALITY" }
                        MetricMini("Nhiệt độ", temp)
                        MetricMini("Độ ẩm", hum)
                        MetricMini(if (nh3?.metric == "NH3") "NH₃" else "Không khí", nh3)
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.End,
        ) {
            TextButton(onClick = onOpenIot) {
                Text("Xem cảm biến", color = glass.primaryText)
            }
            if (canControl) {
                TextButton(onClick = onOpenControl) {
                    Text("Điều khiển", color = glass.warmHighlight)
                }
            }
        }
    }
}

@Composable
private fun MetricMini(label: String, reading: SensorReadingDto?) {
    val glass = LocalGlassColors.current
    Column {
        Text(label, color = glass.textMuted, fontSize = 11.sp)
        if (reading == null) {
            TabularValueText("—", fontSize = 15.sp, color = glass.textMuted)
        } else {
            val formatted = String.format(Locale.US, "%.1f%s", reading.value, Labels.metricUnit(reading.metric, reading.unit))
            val toneColor = when (reading.qualityStatus.uppercase()) {
                "BAD" -> glass.critical
                "STALE", "UNCERTAIN" -> glass.warning
                else -> glass.textPrimary
            }
            TabularValueText(formatted, fontSize = 15.sp, color = toneColor)
        }
    }
}
