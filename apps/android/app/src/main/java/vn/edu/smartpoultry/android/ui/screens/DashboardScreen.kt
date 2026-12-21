package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.CircularProgressIndicator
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
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.DashboardSummaryDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.SensorReadingDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassSpotlightCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.components.TabularValueText
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import java.util.Locale

@Composable
fun DashboardScreen(
    repository: PoultryRepository,
    onOpenHouseIot: (String) -> Unit,
    onOpenHouseControl: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()

    var summary by remember { mutableStateOf<DashboardSummaryDto?>(null) }
    var visibleHouses by remember { mutableStateOf<List<HouseDto>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load() {
        scope.launch {
            loading = true
            error = null
            try {
                val dash = repository.getDashboardSummary()
                summary = dash
                visibleHouses = repository.filterVisibleHouses(dash.houses)
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được tổng quan trang trại"
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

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
                        text = "Bảng điều khiển",
                        color = glass.textPrimary,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "Theo dõi nhiệt độ, độ ẩm, NH₃ và cảnh báo theo thời gian thực",
                        color = glass.textMuted,
                        fontSize = 12.sp,
                    )
                }
                IconButton(onClick = { load() }) {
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
            item {
                GlassSpotlightCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Tổng quan vận hành", color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
                        StatusBadge(
                            text = if (dash.counts.openAlerts > 0) "${dash.counts.openAlerts} cảnh báo mở" else "Bình thường",
                            tone = if (dash.counts.openAlerts > 0) BadgeTone.CRITICAL else BadgeTone.NORMAL,
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        KpiTile("Chuồng", visibleHouses.size.toString(), Modifier.weight(1f))
                        KpiTile("Đàn nuôi", dash.counts.activeFlocks.toString(), Modifier.weight(1f))
                        KpiTile("Trực tuyến", dash.counts.onlineDevices.toString(), Modifier.weight(1f))
                    }
                }
            }

            if (visibleHouses.isEmpty()) {
                item {
                    GlassCard(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = if (repository.isStaffOnly()) {
                                "Tài khoản Nhân viên chưa được gán chuồng nào."
                            } else {
                                "Chưa có chuồng nuôi nào trong hệ thống."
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
        }
    }
}

@Composable
private fun KpiTile(label: String, value: String, modifier: Modifier = Modifier) {
    val glass = LocalGlassColors.current
    GlassSubtile(modifier = modifier) {
        Text(text = label, color = glass.textMuted, fontSize = 11.sp)
        TabularValueText(text = value, fontSize = 20.sp)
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
                    Text("Điều khiển quạt", color = glass.warmHighlight)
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
                "STALE", "UNCERTAIN" -> glass.attention
                else -> glass.textPrimary
            }
            TabularValueText(formatted, fontSize = 15.sp, color = toneColor)
        }
    }
}
