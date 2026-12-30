package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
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
import vn.edu.smartpoultry.android.data.model.ControlHistoryReportDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.HouseEnvironmentReportDto
import vn.edu.smartpoultry.android.data.model.asReadableString
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.EnvironmentLineChart
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.HousePillSelector
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.components.TabularValueText
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import java.time.Instant
import java.time.temporal.ChronoUnit

private enum class ReportTab(val label: String) {
    ENV("Môi trường"),
    CONTROL("Lịch sử điều khiển"),
}

@Composable
fun ReportsScreen(
    repository: PoultryRepository,
    houses: List<HouseDto>,
    selectedHouseId: String?,
    onSelectHouse: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()

    var tab by remember { mutableStateOf(ReportTab.ENV) }
    var envReport by remember { mutableStateOf<HouseEnvironmentReportDto?>(null) }
    var controlHistory by remember { mutableStateOf<ControlHistoryReportDto?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load(houseId: String?) {
        if (houseId.isNullOrBlank()) return
        scope.launch {
            error = null
            try {
                val to = Instant.now().toString()
                val from = Instant.now().minus(24, ChronoUnit.HOURS).toString()
                envReport = runCatching { repository.getEnvironmentReport(houseId, from, to) }.getOrNull()
                controlHistory = runCatching { repository.getControlHistory(houseId) }.getOrNull()
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được báo cáo"
            }
        }
    }

    LaunchedEffect(selectedHouseId) { load(selectedHouseId) }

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
                    Text("Báo cáo & Thống kê", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("Tổng hợp 24 giờ gần nhất theo chuồng", color = glass.textMuted, fontSize = 12.sp)
                }
                IconButton(onClick = { load(selectedHouseId) }) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                }
            }
        }

        item {
            HousePillSelector(houses = houses, selectedHouseId = selectedHouseId, onSelect = onSelectHouse)
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ReportTab.entries.forEach { t ->
                    FilterChip(
                        selected = tab == t,
                        onClick = { tab = t },
                        label = { Text(t.label, fontSize = 12.sp) },
                    )
                }
            }
        }

        if (!error.isNullOrBlank()) {
            item { StatusBadge(text = error!!, tone = BadgeTone.CRITICAL, modifier = Modifier.fillMaxWidth()) }
        }

        when (tab) {
            ReportTab.ENV -> {
                val metrics = envReport?.metrics.orEmpty()
                if (metrics.isEmpty()) {
                    item { GlassCard(modifier = Modifier.fillMaxWidth()) { Text("Chưa có dữ liệu báo cáo môi trường 24h.", color = glass.textMuted) } }
                } else {
                    items(metrics, key = { it.metric }) { m ->
                        GlassCard(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(Labels.metric(m.metric), color = glass.textPrimary, fontWeight = FontWeight.Bold)
                                StatusBadge(text = "${m.sampleCount} mẫu", tone = BadgeTone.NEUTRAL)
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                GlassSubtile(modifier = Modifier.weight(1f)) {
                                    Text("Thấp nhất", color = glass.textMuted, fontSize = 11.sp)
                                    TabularValueText(m.minValue.asReadableString(), fontSize = 14.sp)
                                }
                                GlassSubtile(modifier = Modifier.weight(1f)) {
                                    Text("Trung bình", color = glass.textMuted, fontSize = 11.sp)
                                    TabularValueText(m.avgValue.asReadableString(), fontSize = 14.sp, color = glass.primaryText)
                                }
                                GlassSubtile(modifier = Modifier.weight(1f)) {
                                    Text("Cao nhất", color = glass.textMuted, fontSize = 11.sp)
                                    TabularValueText(m.maxValue.asReadableString(), fontSize = 14.sp)
                                }
                            }
                            val pts = m.series.map { it.value }
                            if (pts.size >= 2) {
                                val metricColor = when (m.metric.uppercase()) {
                                    "HUMIDITY" -> glass.cold
                                    "NH3", "AIR_QUALITY" -> glass.normal
                                    else -> glass.critical
                                }
                                EnvironmentLineChart(
                                    values = pts,
                                    lineColor = metricColor,
                                    unit = Labels.metricUnit(m.metric, m.unit),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(100.dp),
                                )
                            }
                        }
                    }
                }
            }

            ReportTab.CONTROL -> {
                val cmds = controlHistory?.commands?.content.orEmpty()
                if (cmds.isEmpty()) {
                    item { GlassCard(modifier = Modifier.fillMaxWidth()) { Text("Chưa có lịch sử lệnh điều khiển.", color = glass.textMuted) } }
                } else {
                    items(cmds, key = { it.effectiveId().ifBlank { "${it.deviceId}-${it.issuedAt}" } }) { cmd ->
                        GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "${Labels.commandType(cmd.commandType)} · ${Labels.controlMode(cmd.sourceMode)}",
                                        color = glass.textPrimary,
                                        fontWeight = FontWeight.Medium,
                                        fontSize = 13.sp,
                                    )
                                    Text(cmd.issuedAt, color = glass.textMuted, fontSize = 11.sp)
                                }
                                StatusBadge(
                                    text = Labels.commandStatus(cmd.status),
                                    tone = when (cmd.status.uppercase()) {
                                        "ACKNOWLEDGED" -> BadgeTone.NORMAL
                                        "FAILED", "TIMEOUT" -> BadgeTone.CRITICAL
                                        else -> BadgeTone.ATTENTION
                                    },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
