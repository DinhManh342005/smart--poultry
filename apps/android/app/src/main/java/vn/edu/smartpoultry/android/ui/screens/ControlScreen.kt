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
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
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
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.ControlDecisionDto
import vn.edu.smartpoultry.android.data.model.ControlModeDto
import vn.edu.smartpoultry.android.data.model.DeviceCommandDetailDto
import vn.edu.smartpoultry.android.data.model.DeviceDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassSpotlightCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.HousePillSelector
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.components.TabularValueText
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import kotlin.math.roundToInt

@Composable
fun ControlScreen(
    repository: PoultryRepository,
    houses: List<HouseDto>,
    selectedHouseId: String?,
    onSelectHouse: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()
    val canControl = repository.canControlDevices()

    var controlMode by remember { mutableStateOf<ControlModeDto?>(null) }
    var devices by remember { mutableStateOf<List<DeviceDto>>(emptyList()) }
    var recommendations by remember { mutableStateOf<List<ControlDecisionDto>>(emptyList()) }
    var commands by remember { mutableStateOf<List<DeviceCommandDetailDto>>(emptyList()) }
    var fanSpeed by remember { mutableFloatStateOf(80f) }
    var busy by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load(houseId: String) {
        scope.launch {
            error = null
            try {
                controlMode = repository.getControlMode(houseId)
                val houseDevices = repository.listDevices(houseId)
                devices = houseDevices
                recommendations = repository.listRecommendations(houseId)
                val targetDevice = houseDevices.firstOrNull()
                commands = if (targetDevice != null) repository.listDeviceCommands(targetDevice.id) else emptyList()
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được trạng thái điều khiển"
            }
        }
    }

    LaunchedEffect(selectedHouseId) {
        if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId)
    }

    val primaryDevice = devices.firstOrNull()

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
                Text("Điều khiển thiết bị", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                IconButton(onClick = { if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId) }) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                }
            }
        }

        item {
            HousePillSelector(houses = houses, selectedHouseId = selectedHouseId, onSelect = onSelectHouse)
        }

        if (!canControl) {
            item {
                StatusBadge(
                    text = "Tài khoản Nhân viên chỉ xem trạng thái — không có quyền điều khiển quạt",
                    tone = BadgeTone.ATTENTION,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        if (!feedback.isNullOrBlank()) {
            item { StatusBadge(text = feedback!!, tone = BadgeTone.NORMAL, modifier = Modifier.fillMaxWidth()) }
        }
        if (!error.isNullOrBlank()) {
            item { StatusBadge(text = error!!, tone = BadgeTone.CRITICAL, modifier = Modifier.fillMaxWidth()) }
        }

        item {
            GlassSpotlightCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Chế độ điều khiển", color = glass.textMuted, fontSize = 12.sp)
                        Text(
                            text = Labels.controlMode(controlMode?.mode),
                            color = glass.textPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                    StatusBadge(
                        text = primaryDevice?.let { Labels.deviceStatus(it.status) } ?: "Chưa có thiết bị",
                        tone = if (primaryDevice?.status == "ONLINE") BadgeTone.NORMAL else BadgeTone.ATTENTION,
                    )
                }

                if (primaryDevice != null && canControl) {
                    Text(
                        text = "Thiết bị: ${primaryDevice.deviceCode}",
                        color = glass.textMuted,
                        fontSize = 12.sp,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Tốc độ quạt", color = glass.textPrimary, fontSize = 13.sp)
                        TabularValueText("${fanSpeed.roundToInt()}%", fontSize = 16.sp)
                    }
                    Slider(
                        value = fanSpeed,
                        onValueChange = { fanSpeed = it },
                        valueRange = 0f..100f,
                        steps = 9,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Button(
                            enabled = !busy,
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                            onClick = {
                                scope.launch {
                                    busy = true
                                    error = null
                                    feedback = null
                                    try {
                                        val created = repository.sendFanCommand(primaryDevice.id, "SET_SPEED", fanSpeed.roundToInt())
                                        feedback = "Đã gửi lệnh SET_SPEED ${fanSpeed.roundToInt()}% (${created.status})"
                                        if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId)
                                    } catch (ex: Exception) {
                                        error = ex.message
                                    } finally {
                                        busy = false
                                    }
                                }
                            },
                        ) { Text("Đặt tốc độ") }

                        OutlinedButton(
                            enabled = !busy,
                            modifier = Modifier.weight(1f),
                            onClick = {
                                scope.launch {
                                    busy = true
                                    error = null
                                    feedback = null
                                    try {
                                        val created = repository.sendFanCommand(primaryDevice.id, "TURN_OFF")
                                        feedback = "Đã gửi lệnh Tắt quạt (${created.status})"
                                        if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId)
                                    } catch (ex: Exception) {
                                        error = ex.message
                                    } finally {
                                        busy = false
                                    }
                                }
                            },
                        ) { Text("Tắt quạt") }
                    }
                }
            }
        }

        val pendingRecs = recommendations.filter {
            it.decision?.get("status")?.jsonPrimitive?.contentOrNull.equals("PENDING_APPROVAL", ignoreCase = true)
        }
        if (pendingRecs.isNotEmpty()) {
            item {
                Text("Khuyến nghị AI chờ duyệt (${pendingRecs.size})", color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
            }
            items(pendingRecs, key = { it.id }) { rec ->
                val actionCode = rec.decision?.get("actionCode")?.jsonPrimitive?.contentOrNull ?: "Khuyến nghị AI"
                val reason = rec.decision?.get("reason")?.jsonPrimitive?.contentOrNull ?: ""
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text(actionCode, color = glass.warmHighlight, fontWeight = FontWeight.Bold)
                    if (reason.isNotBlank()) {
                        Text(reason, color = glass.textMuted, fontSize = 12.sp)
                    }
                    if (canControl) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                enabled = !busy,
                                colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                                onClick = {
                                    scope.launch {
                                        busy = true
                                        error = null
                                        try {
                                            repository.acceptRecommendation(rec.id)
                                            feedback = "Đã chấp nhận khuyến nghị $actionCode"
                                            if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId)
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busy = false
                                        }
                                    }
                                },
                            ) { Text("Chấp nhận") }
                            OutlinedButton(
                                enabled = !busy,
                                onClick = {
                                    scope.launch {
                                        busy = true
                                        error = null
                                        try {
                                            repository.rejectRecommendation(rec.id)
                                            feedback = "Đã từ chối khuyến nghị $actionCode"
                                            if (!selectedHouseId.isNullOrBlank()) load(selectedHouseId)
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busy = false
                                        }
                                    }
                                },
                            ) { Text("Từ chối") }
                        }
                    }
                }
            }
        }

        item {
            Text("Lịch sử lệnh gần đây (${commands.size})", color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
        }
        items(commands, key = { it.effectiveId().ifBlank { it.issuedAt } }) { cmd ->
            val tone = when (cmd.status.uppercase()) {
                "ACKNOWLEDGED" -> BadgeTone.NORMAL
                "FAILED", "TIMEOUT" -> BadgeTone.CRITICAL
                else -> BadgeTone.ATTENTION
            }
            GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text(
                            text = "${Labels.commandType(cmd.commandType)} · ${Labels.controlMode(cmd.sourceMode)}",
                            color = glass.textPrimary,
                            fontWeight = FontWeight.Medium,
                        )
                        Text(cmd.issuedAt, color = glass.textMuted, fontSize = 11.sp)
                    }
                    StatusBadge(text = Labels.commandStatus(cmd.status), tone = tone)
                }
            }
        }
    }
}
