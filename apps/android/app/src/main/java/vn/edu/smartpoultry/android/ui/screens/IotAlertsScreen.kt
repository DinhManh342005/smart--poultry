package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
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
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.AlertDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.HouseThresholdDto
import vn.edu.smartpoultry.android.data.model.SensorReadingDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.HousePillSelector
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.components.TabularValueText
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import java.util.Locale

private const val IOT_AUTO_REFRESH_MS = 7_000L

private val METRIC_ORDER = mapOf(
    "TEMPERATURE" to 0,
    "HUMIDITY" to 1,
    "AIR_QUALITY" to 2,
    "NH3" to 3,
    "CO2" to 4,
    "LIGHT_INTENSITY" to 5,
)

@Composable
fun IotAlertsScreen(
    repository: PoultryRepository,
    houses: List<HouseDto>,
    selectedHouseId: String?,
    onSelectHouse: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()
    val canManageAlerts = repository.canControlDevices()

    var sensors by remember { mutableStateOf<List<SensorReadingDto>>(emptyList()) }
    var thresholds by remember { mutableStateOf<List<HouseThresholdDto>>(emptyList()) }
    var alerts by remember { mutableStateOf<List<AlertDto>>(emptyList()) }
    var busyAlertId by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    suspend fun fetchData(houseId: String, silent: Boolean) {
        if (!silent) error = null
        try {
            val latest = repository.getLatestHouseSensors(houseId).sensors
            val thresholdList = runCatching { repository.getHouseThresholds(houseId) }.getOrDefault(emptyList())
            val alertList = repository.listAlerts(houseId = houseId)
            sensors = latest
            thresholds = thresholdList
            alerts = alertList
            if (!silent) error = null
        } catch (ex: Exception) {
            if (!silent) {
                error = ex.message ?: "Không tải được cảm biến và cảnh báo"
            }
        }
    }

    LaunchedEffect(selectedHouseId) {
        if (selectedHouseId.isNullOrBlank()) return@LaunchedEffect
        fetchData(selectedHouseId, silent = false)
        while (true) {
            delay(IOT_AUTO_REFRESH_MS)
            fetchData(selectedHouseId, silent = true)
        }
    }

    val thresholdsByMetric = remember(thresholds) {
        thresholds.associateBy { it.metric.uppercase() }
    }

    val groupedByZone = remember(sensors) {
        sensors
            .groupBy { it.zoneId?.takeIf { z -> z.isNotBlank() } ?: "CHUNG" }
            .toSortedMap()
            .mapValues { (_, list) ->
                list.sortedBy { METRIC_ORDER[it.metric.uppercase()] ?: 99 }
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
                    Text("Giám sát IoT & Cảnh báo", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("Tự động cập nhật mỗi 7 giây", color = glass.textMuted, fontSize = 11.sp)
                }
                IconButton(onClick = {
                    if (!selectedHouseId.isNullOrBlank()) {
                        scope.launch { fetchData(selectedHouseId, silent = false) }
                    }
                }) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                }
            }
        }

        item {
            HousePillSelector(houses = houses, selectedHouseId = selectedHouseId, onSelect = onSelectHouse)
        }

        if (!error.isNullOrBlank()) {
            item { StatusBadge(text = error!!, tone = BadgeTone.CRITICAL, modifier = Modifier.fillMaxWidth()) }
        }

        if (groupedByZone.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Chưa có dữ liệu cảm biến cho chuồng này.", color = glass.textMuted)
                }
            }
        } else {
            groupedByZone.forEach { (zone, readings) ->
                val deviceCodes = readings.mapNotNull { it.deviceCode }.distinct().joinToString(", ")
                item(key = "zone-$zone") {
                    GlassCard(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column {
                                Text(
                                    text = "Khu vực $zone",
                                    color = glass.primaryText,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                                if (deviceCodes.isNotBlank()) {
                                    Text(deviceCodes, color = glass.textMuted, fontSize = 11.sp)
                                }
                            }
                            StatusBadge(text = "${readings.size} chỉ số", tone = BadgeTone.NEUTRAL)
                        }

                        readings.forEach { reading ->
                            val threshold = thresholdsByMetric[reading.metric.uppercase()]
                                ?: if (reading.metric.equals("NH3", ignoreCase = true)) {
                                    thresholdsByMetric["AIR_QUALITY"]
                                } else {
                                    null
                                }
                            val level = threshold?.classify(reading.value) ?: "UNKNOWN"
                            val levelTone = when (level) {
                                "NORMAL" -> BadgeTone.NORMAL
                                "ATTENTION" -> BadgeTone.WARNING
                                "CRITICAL" -> BadgeTone.CRITICAL
                                else -> BadgeTone.NEUTRAL
                            }
                            val valueColor = when (level) {
                                "CRITICAL" -> glass.critical
                                "ATTENTION" -> glass.warning
                                "NORMAL" -> glass.normal
                                else -> glass.textPrimary
                            }
                            val rangeText = threshold?.let {
                                val lo = it.minNormalValue()
                                val hi = it.maxNormalValue()
                                if (lo != null || hi != null) {
                                    "Chuẩn ${lo?.let { v -> formatNum(v) } ?: "—"}–${hi?.let { v -> formatNum(v) } ?: "—"}"
                                } else {
                                    null
                                }
                            }

                            GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = Labels.metric(reading.metric),
                                            color = glass.textPrimary,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 13.sp,
                                        )
                                        Text(
                                            text = "${reading.deviceCode ?: reading.deviceId}${rangeText?.let { " · $it" } ?: ""}",
                                            color = glass.textMuted,
                                            fontSize = 11.sp,
                                        )
                                    }
                                    Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        TabularValueText(
                                            text = String.format(
                                                Locale.US,
                                                "%.1f %s",
                                                reading.value,
                                                Labels.metricUnit(reading.metric, reading.unit),
                                            ),
                                            fontSize = 18.sp,
                                            color = valueColor,
                                        )
                                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                            if (level != "UNKNOWN") {
                                                StatusBadge(
                                                    text = Labels.thresholdLevel(level),
                                                    tone = levelTone,
                                                )
                                            }
                                            StatusBadge(
                                                text = Labels.quality(reading.qualityStatus),
                                                tone = when (reading.qualityStatus.uppercase()) {
                                                    "GOOD" -> BadgeTone.NORMAL
                                                    "BAD" -> BadgeTone.CRITICAL
                                                    else -> BadgeTone.WARNING
                                                },
                                            )
                                        }
                                    }
                                }
                                if (threshold != null) {
                                    vn.edu.smartpoultry.android.ui.components.ThresholdBar(
                                        value = reading.value,
                                        minNormal = threshold.minNormalValue(),
                                        maxNormal = threshold.maxNormalValue(),
                                        minAttention = threshold.minAttentionValue(),
                                        maxAttention = threshold.maxAttentionValue(),
                                        minCritical = threshold.minCriticalValue(),
                                        maxCritical = threshold.maxCriticalValue(),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(top = 4.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "Cảnh báo (${alerts.size})",
                color = glass.textPrimary,
                fontSize = 16.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }

        if (alerts.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Không có cảnh báo nào.", color = glass.textMuted)
                }
            }
        } else {
            items(alerts, key = { it.id }) { alert ->
                val tone = when (alert.severity.uppercase()) {
                    "CRITICAL" -> BadgeTone.CRITICAL
                    "WARNING" -> BadgeTone.WARNING
                    else -> BadgeTone.COLD
                }
                val statusTone = when (alert.status.uppercase()) {
                    "OPEN" -> BadgeTone.WARNING
                    "ACKNOWLEDGED", "IN_PROGRESS" -> BadgeTone.COLD
                    "RESOLVED" -> BadgeTone.NORMAL
                    else -> BadgeTone.NEUTRAL
                }
                val isTerminal = alert.status.uppercase() in setOf("RESOLVED", "DISMISSED")
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        StatusBadge(text = Labels.alertSeverity(alert.severity), tone = tone)
                        StatusBadge(text = Labels.alertStatus(alert.status), tone = statusTone)
                    }
                    Text(alert.title, color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
                    if (!alert.description.isNullOrBlank()) {
                        Text(alert.description, color = glass.textMuted, fontSize = 12.sp)
                    }
                    if (!isTerminal && canManageAlerts) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (alert.status.equals("OPEN", ignoreCase = true)) {
                                OutlinedButton(
                                    enabled = busyAlertId == null,
                                    shape = RoundedCornerShape(999.dp),
                                    onClick = {
                                        scope.launch {
                                            busyAlertId = alert.id
                                            try {
                                                repository.acknowledgeAlert(alert.id)
                                                if (!selectedHouseId.isNullOrBlank()) {
                                                    fetchData(selectedHouseId, silent = true)
                                                }
                                            } catch (ex: Exception) {
                                                error = ex.message
                                            } finally {
                                                busyAlertId = null
                                            }
                                        }
                                    },
                                ) {
                                    Text("Xác nhận")
                                }
                            }
                            Button(
                                enabled = busyAlertId == null,
                                shape = RoundedCornerShape(999.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = glass.primaryAccent,
                                    contentColor = glass.primaryOnAccent,
                                ),
                                onClick = {
                                    scope.launch {
                                        busyAlertId = alert.id
                                        try {
                                            repository.resolveAlert(alert.id)
                                            if (!selectedHouseId.isNullOrBlank()) {
                                                fetchData(selectedHouseId, silent = true)
                                            }
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busyAlertId = null
                                        }
                                    }
                                },
                            ) {
                                Text("Hoàn tất")
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun formatNum(value: Double): String =
    if (value % 1.0 == 0.0) value.toInt().toString() else String.format(Locale.US, "%.1f", value)
