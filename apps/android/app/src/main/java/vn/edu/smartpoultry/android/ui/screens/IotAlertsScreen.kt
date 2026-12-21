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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.AlertDto
import vn.edu.smartpoultry.android.data.model.HouseDto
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

@Composable
fun IotAlertsScreen(
    repository: PoultryRepository,
    houses: List<HouseDto>,
    selectedHouseId: String?,
    onSelectHouse: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()

    var sensors by remember { mutableStateOf<List<SensorReadingDto>>(emptyList()) }
    var alerts by remember { mutableStateOf<List<AlertDto>>(emptyList()) }
    var busyAlertId by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load(houseId: String) {
        scope.launch {
            error = null
            try {
                sensors = repository.getLatestHouseSensors(houseId).sensors
                alerts = repository.listAlerts(houseId = houseId)
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được cảm biến và cảnh báo"
            }
        }
    }

    LaunchedEffect(selectedHouseId) {
        if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId)
    }

    val groupedByZone = sensors
        .groupBy { it.zoneId?.takeIf { z -> z.isNotBlank() } ?: "CHUNG" }
        .toSortedMap()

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
                Text("Giám sát IoT & Cảnh báo", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                IconButton(onClick = { if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId) }) {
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
                item(key = "zone-$zone") {
                    GlassCard(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = "Khu vực $zone",
                            color = glass.primaryText,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                        )
                        readings.forEach { reading ->
                            GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column {
                                        Text(Labels.metric(reading.metric), color = glass.textPrimary, fontWeight = FontWeight.Medium)
                                        Text(
                                            text = "${reading.deviceCode ?: reading.deviceId} · ${reading.measuredAt}",
                                            color = glass.textMuted,
                                            fontSize = 11.sp,
                                        )
                                    }
                                    Column(horizontalAlignment = Alignment.End) {
                                        TabularValueText(
                                            text = String.format(
                                                Locale.US,
                                                "%.1f %s",
                                                reading.value,
                                                Labels.metricUnit(reading.metric, reading.unit),
                                            ),
                                            fontSize = 17.sp,
                                        )
                                        StatusBadge(
                                            text = Labels.quality(reading.qualityStatus),
                                            tone = when (reading.qualityStatus.uppercase()) {
                                                "GOOD" -> BadgeTone.NORMAL
                                                "BAD" -> BadgeTone.CRITICAL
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
                    "WARNING" -> BadgeTone.ATTENTION
                    else -> BadgeTone.COLD
                }
                val isTerminal = alert.status.uppercase() in setOf("RESOLVED", "DISMISSED")
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        StatusBadge(text = Labels.alertSeverity(alert.severity), tone = tone)
                        StatusBadge(text = Labels.alertStatus(alert.status), tone = BadgeTone.NEUTRAL)
                    }
                    Text(alert.title, color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
                    if (!alert.description.isNullOrBlank()) {
                        Text(alert.description, color = glass.textMuted, fontSize = 12.sp)
                    }
                    if (!isTerminal) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (alert.status.equals("OPEN", ignoreCase = true)) {
                                OutlinedButton(
                                    enabled = busyAlertId == null,
                                    onClick = {
                                        scope.launch {
                                            busyAlertId = alert.id
                                            try {
                                                repository.acknowledgeAlert(alert.id)
                                                if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId)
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
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = glass.primaryAccent,
                                    contentColor = Color.White,
                                ),
                                onClick = {
                                    scope.launch {
                                        busyAlertId = alert.id
                                        try {
                                            repository.resolveAlert(alert.id)
                                            if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId)
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busyAlertId = null
                                        }
                                    }
                                },
                            ) {
                                Text("Đã xử lý")
                            }
                        }
                    }
                }
            }
        }
    }
}
