package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.ControlDecisionDto
import vn.edu.smartpoultry.android.data.model.ControlModeDto
import vn.edu.smartpoultry.android.data.model.ControlPolicyDto
import vn.edu.smartpoultry.android.data.model.DeviceCommandDetailDto
import vn.edu.smartpoultry.android.data.model.DeviceDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassNoticeBanner
import vn.edu.smartpoultry.android.ui.components.GlassSpotlightCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.HousePillSelector
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.components.TabularValueText
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import kotlin.math.roundToInt

private const val CONTROL_AUTO_REFRESH_MS = 7_000L

@OptIn(ExperimentalLayoutApi::class)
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
    var policies by remember { mutableStateOf<List<ControlPolicyDto>>(emptyList()) }
    var devices by remember { mutableStateOf<List<DeviceDto>>(emptyList()) }
    var recommendations by remember { mutableStateOf<List<ControlDecisionDto>>(emptyList()) }
    var commands by remember { mutableStateOf<List<DeviceCommandDetailDto>>(emptyList()) }
    val fanSpeeds = remember { mutableStateMapOf<String, Float>() }
    var busyAction by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    suspend fun fetchData(houseId: String, silent: Boolean) {
        if (!silent) error = null
        try {
            val modeRes = repository.getControlMode(houseId)
            val policyList = runCatching { repository.listControlPolicies(houseId) }.getOrDefault(emptyList())
            val houseDevices = repository.listDevices(houseId)
            val recList = runCatching { repository.listRecommendations(houseId) }.getOrDefault(emptyList())
            val controllable = houseDevices.filter { it.isControllable() }

            val mergedCommands = controllable
                .take(5)
                .flatMap { dev ->
                    runCatching { repository.listDeviceCommands(dev.id, size = 5) }.getOrDefault(emptyList())
                }
                .sortedByDescending { it.issuedAt }
                .take(15)

            controlMode = modeRes
            policies = policyList
            devices = houseDevices
            recommendations = recList
            commands = mergedCommands

            controllable.forEach { dev ->
                if (dev.isFan() && !fanSpeeds.containsKey(dev.id)) {
                    val initialSpeed = dev.configuration?.get("speedPercent")?.jsonPrimitive?.intOrNull
                        ?: dev.configuration?.get("speed")?.jsonPrimitive?.intOrNull
                        ?: 70
                    fanSpeeds[dev.id] = initialSpeed.coerceIn(0, 100).toFloat()
                }
            }
            if (!silent) error = null
        } catch (ex: Exception) {
            if (!silent) {
                error = ex.message ?: "Không tải được trạng thái điều khiển"
            }
        }
    }

    LaunchedEffect(selectedHouseId) {
        if (selectedHouseId.isNullOrBlank()) return@LaunchedEffect
        fetchData(selectedHouseId, silent = false)
        while (true) {
            delay(CONTROL_AUTO_REFRESH_MS)
            fetchData(selectedHouseId, silent = true)
        }
    }

    val controllableDevices = remember(devices) { devices.filter { it.isControllable() } }
    val deviceCodeById = remember(devices) { devices.associate { it.id to it.deviceCode } }
    val activePolicyId = remember(policies, controlMode) {
        policies.firstOrNull { it.active }?.id ?: controlMode?.policyId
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
                    Text("Điều khiển thiết bị", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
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
            HousePillSelector(houses = houses, selectedHouseId = selectedHouseId, onSelect = {
                feedback = null
                onSelectHouse(it)
            })
        }

        item {
            GlassNoticeBanner(
                title = "Rào chắn an toàn đang bật · Safe-State",
                body = "Tự chặn lệnh nếu cảm biến lỗi hoặc trễ tín hiệu; thiết bị tự đưa về trạng thái an toàn khi mất kết nối. AI không bao giờ điều khiển trực tiếp.",
                icon = Icons.Rounded.VerifiedUser,
                accentColor = glass.normal,
                modifier = Modifier.fillMaxWidth(),
            )
        }

        if (!canControl) {
            item {
                StatusBadge(
                    text = "Tài khoản Nhân viên chỉ xem trạng thái — không có quyền đổi chế độ hay gửi lệnh",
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

        // 3 Control Modes card (MANUAL / AI_ASSISTED / AUTOMATIC)
        item {
            val currentMode = controlMode?.mode?.uppercase() ?: "MANUAL"
            val isEnabled = controlMode?.enabled ?: true
            GlassSpotlightCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Chế độ vận hành chuồng", color = glass.textMuted, fontSize = 12.sp)
                        Text(
                            text = Labels.controlMode(currentMode),
                            color = glass.textPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                    StatusBadge(
                        text = if (isEnabled) "Cho phép thực thi" else "Tạm dừng",
                        tone = if (isEnabled) BadgeTone.NORMAL else BadgeTone.CRITICAL,
                    )
                }

                if (canControl && !selectedHouseId.isNullOrBlank()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        listOf(
                            "MANUAL" to "Thủ công",
                            "AI_ASSISTED" to "AI hỗ trợ",
                            "AUTOMATIC" to "Tự động",
                        ).forEach { (modeCode, label) ->
                            val selected = currentMode == modeCode
                            FilterChip(
                                selected = selected,
                                enabled = !busyAction,
                                modifier = Modifier.weight(1f),
                                onClick = {
                                    if (selected) return@FilterChip
                                    scope.launch {
                                        busyAction = true
                                        error = null
                                        feedback = null
                                        try {
                                            val updated = repository.updateControlMode(
                                                houseId = selectedHouseId,
                                                mode = modeCode,
                                                policyId = activePolicyId,
                                                enabled = isEnabled,
                                            )
                                            controlMode = updated
                                            feedback = "Đã chuyển chế độ sang ${Labels.controlMode(updated.mode)}"
                                            fetchData(selectedHouseId, silent = true)
                                        } catch (ex: Exception) {
                                            error = ex.message ?: "Không thể đổi chế độ điều khiển"
                                        } finally {
                                            busyAction = false
                                        }
                                    }
                                },
                                label = { Text(label, fontSize = 12.sp, maxLines = 1) },
                            )
                        }
                    }

                    OutlinedButton(
                        enabled = !busyAction,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(999.dp),
                        onClick = {
                            scope.launch {
                                busyAction = true
                                error = null
                                feedback = null
                                try {
                                    val updated = repository.updateControlMode(
                                        houseId = selectedHouseId,
                                        mode = currentMode,
                                        policyId = activePolicyId,
                                        enabled = !isEnabled,
                                    )
                                    controlMode = updated
                                    feedback = if (updated.enabled) {
                                        "Đã bật lại thực thi lệnh điều khiển"
                                    } else {
                                        "Đã tạm dừng thực thi lệnh điều khiển"
                                    }
                                } catch (ex: Exception) {
                                    error = ex.message ?: "Không cập nhật được trạng thái thực thi"
                                } finally {
                                    busyAction = false
                                }
                            }
                        },
                    ) {
                        Text(if (isEnabled) "Tạm dừng thực thi" else "Bật lại thực thi")
                    }
                }
            }
        }

        // All Controllable Actuators in the House
        item {
            Text(
                text = "Thiết bị chấp hành (${controllableDevices.size})",
                color = glass.textPrimary,
                fontSize = 16.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }

        if (controllableDevices.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "Chuồng này chưa có thiết bị chấp hành (Quạt, Đèn sưởi, Gateway).",
                        color = glass.textMuted,
                        fontSize = 13.sp,
                    )
                }
            }
        } else {
            items(controllableDevices, key = { it.id }) { device ->
                ActuatorControlCard(
                    device = device,
                    canControl = canControl,
                    busy = busyAction,
                    fanSpeed = fanSpeeds[device.id] ?: 70f,
                    onFanSpeedChange = { fanSpeeds[device.id] = it },
                    onSendCommand = { commandType, desiredState, label ->
                        if (selectedHouseId.isNullOrBlank()) return@ActuatorControlCard
                        scope.launch {
                            busyAction = true
                            error = null
                            feedback = null
                            try {
                                val created = repository.sendDeviceCommand(
                                    deviceId = device.id,
                                    commandType = commandType,
                                    desiredState = desiredState,
                                )
                                feedback = "${device.deviceCode}: $label (${Labels.commandStatus(created.status)})"
                                fetchData(selectedHouseId, silent = true)
                            } catch (ex: Exception) {
                                error = ex.message ?: "Gửi lệnh thất bại"
                            } finally {
                                busyAction = false
                            }
                        }
                    },
                )
            }
        }

        // Pending AI Recommendations
        val pendingRecs = recommendations.filter {
            it.decision?.get("status")?.jsonPrimitive?.contentOrNull.equals("PENDING_APPROVAL", ignoreCase = true)
        }
        if (pendingRecs.isNotEmpty()) {
            item {
                Text(
                    text = "Khuyến nghị AI chờ duyệt (${pendingRecs.size})",
                    color = glass.textPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }
            items(pendingRecs, key = { it.id }) { rec ->
                val summary = rec.decision?.get("summary")?.jsonPrimitive?.contentOrNull
                    ?: rec.decision?.get("reason")?.jsonPrimitive?.contentOrNull
                    ?: rec.decision?.get("actionCode")?.jsonPrimitive?.contentOrNull
                    ?: "Khuyến nghị AI"
                val actionCode = rec.decision?.get("actionCode")?.jsonPrimitive?.contentOrNull
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = actionCode ?: "Đề xuất điều khiển",
                            color = glass.warmHighlight,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                        )
                        StatusBadge(text = Labels.recommendationStatus("PENDING_APPROVAL"), tone = BadgeTone.ATTENTION)
                    }
                    Text(summary, color = glass.textPrimary, fontSize = 13.sp)
                    if (canControl && !selectedHouseId.isNullOrBlank()) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                enabled = !busyAction,
                                shape = RoundedCornerShape(999.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                                onClick = {
                                    scope.launch {
                                        busyAction = true
                                        error = null
                                        try {
                                            repository.acceptRecommendation(rec.id)
                                            feedback = "Đã chấp nhận khuyến nghị ${actionCode ?: rec.id.take(8)}"
                                            fetchData(selectedHouseId, silent = true)
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busyAction = false
                                        }
                                    }
                                },
                            ) { Text("Chấp nhận") }
                            OutlinedButton(
                                enabled = !busyAction,
                                shape = RoundedCornerShape(999.dp),
                                onClick = {
                                    scope.launch {
                                        busyAction = true
                                        error = null
                                        try {
                                            repository.rejectRecommendation(rec.id)
                                            feedback = "Đã từ chối khuyến nghị ${actionCode ?: rec.id.take(8)}"
                                            fetchData(selectedHouseId, silent = true)
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busyAction = false
                                        }
                                    }
                                },
                            ) { Text("Từ chối") }
                        }
                    }
                }
            }
        }

        // Recent Command History across Fan + Heater + all actuators
        item {
            Text(
                text = "Lịch sử lệnh gần đây (${commands.size})",
                color = glass.textPrimary,
                fontSize = 16.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }
        if (commands.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Chưa có lệnh điều khiển nào được gửi gần đây.", color = glass.textMuted, fontSize = 13.sp)
                }
            }
        } else {
            items(commands, key = { it.effectiveId().ifBlank { "${it.deviceId}-${it.issuedAt}" } }) { cmd ->
                val tone = when (cmd.status.uppercase()) {
                    "ACKNOWLEDGED" -> BadgeTone.NORMAL
                    "FAILED", "TIMEOUT" -> BadgeTone.CRITICAL
                    else -> BadgeTone.ATTENTION
                }
                val deviceLabel = deviceCodeById[cmd.deviceId] ?: cmd.deviceId.take(8)
                val detailSuffix = buildCommandDetailSummary(cmd.desiredState)
                GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "$deviceLabel · ${Labels.commandType(cmd.commandType)}$detailSuffix",
                                color = glass.textPrimary,
                                fontWeight = FontWeight.Medium,
                                fontSize = 13.sp,
                            )
                            Text(
                                text = "${Labels.controlMode(cmd.sourceMode)} · ${cmd.issuedAt}",
                                color = glass.textMuted,
                                fontSize = 11.sp,
                            )
                        }
                        StatusBadge(text = Labels.commandStatus(cmd.status), tone = tone)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ActuatorControlCard(
    device: DeviceDto,
    canControl: Boolean,
    busy: Boolean,
    fanSpeed: Float,
    onFanSpeedChange: (Float) -> Unit,
    onSendCommand: (commandType: String, desiredState: JsonObject, label: String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val power = device.configuration?.get("power")?.jsonPrimitive?.contentOrNull
    val configSpeed = device.configuration?.get("speedPercent")?.jsonPrimitive?.intOrNull
        ?: device.configuration?.get("speed")?.jsonPrimitive?.intOrNull
    val configTargetC = device.configuration?.get("targetC")?.jsonPrimitive?.intOrNull
    val isOn = power.equals("ON", ignoreCase = true)

    GlassCard(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = device.deviceCode,
                    color = glass.textPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = "${Labels.deviceType(device.deviceType)}${device.protocol?.let { " · $it" } ?: ""}",
                    color = glass.textMuted,
                    fontSize = 12.sp,
                )
            }
            StatusBadge(
                text = Labels.deviceStatus(device.status),
                tone = when (device.status.uppercase()) {
                    "ONLINE" -> BadgeTone.NORMAL
                    "ERROR" -> BadgeTone.CRITICAL
                    "STALE" -> BadgeTone.WARNING
                    else -> BadgeTone.NEUTRAL
                },
            )
        }

        if (power != null || configSpeed != null || configTargetC != null) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                if (power != null) {
                    StatusBadge(
                        text = if (isOn) "Đang bật (ON)" else "Đang tắt (OFF)",
                        tone = if (isOn) BadgeTone.NORMAL else BadgeTone.NEUTRAL,
                    )
                }
                if (configSpeed != null) {
                    StatusBadge(text = "Tốc độ $configSpeed%", tone = BadgeTone.COLD)
                }
                if (configTargetC != null) {
                    StatusBadge(text = "Mục tiêu ${configTargetC}°C", tone = BadgeTone.ATTENTION)
                }
            }
        }

        if (canControl) {
            // 2-state segmented ON/OFF pill matching Web/Desktop ControlPage
            val pillShape = RoundedCornerShape(999.dp)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(pillShape)
                    .background(glass.glassSubtile)
                    .border(1.dp, glass.borderBottom, pillShape)
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(40.dp)
                        .clip(pillShape)
                        .background(if (isOn) glass.primaryAccent else Color.Transparent)
                        .clickable(enabled = !busy) {
                            onSendCommand(
                                "TURN_ON",
                                buildJsonObject { put("power", "ON") },
                                "Bật thiết bị",
                            )
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (isOn) "Đang bật" else "Bật thiết bị",
                        color = if (isOn) glass.primaryOnAccent else glass.textMuted,
                        fontSize = 13.sp,
                        fontWeight = if (isOn) FontWeight.Bold else FontWeight.Medium,
                    )
                }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(40.dp)
                        .clip(pillShape)
                        .background(
                            if (!isOn && power != null) {
                                if (glass.isDark) Color(0x3894A3B8) else Color(0x240F172A)
                            } else {
                                Color.Transparent
                            },
                        )
                        .clickable(enabled = !busy) {
                            onSendCommand(
                                "TURN_OFF",
                                buildJsonObject { put("power", "OFF") },
                                "Tắt thiết bị",
                            )
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (!isOn && power != null) "Đang tắt" else "Tắt",
                        color = if (!isOn && power != null) glass.textPrimary else glass.textMuted,
                        fontSize = 13.sp,
                        fontWeight = if (!isOn && power != null) FontWeight.Bold else FontWeight.Medium,
                    )
                }
            }

            if (device.isFan()) {
                GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Tốc độ quạt", color = glass.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                        TabularValueText("${fanSpeed.roundToInt()}%", fontSize = 15.sp)
                    }
                    Slider(
                        value = fanSpeed,
                        onValueChange = onFanSpeedChange,
                        valueRange = 0f..100f,
                        steps = 9,
                        enabled = !busy,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        listOf(40, 70, 100).forEach { pct ->
                            FilterChip(
                                selected = configSpeed == pct && isOn,
                                enabled = !busy,
                                onClick = {
                                    onFanSpeedChange(pct.toFloat())
                                    onSendCommand(
                                        "SET_SPEED",
                                        buildJsonObject {
                                            put("power", "ON")
                                            put("speed", pct)
                                            put("speedPercent", pct)
                                        },
                                        "Đặt tốc độ $pct%",
                                    )
                                },
                                label = { Text("$pct%", fontSize = 11.sp) },
                            )
                        }
                        Button(
                            enabled = !busy,
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                            onClick = {
                                val pct = fanSpeed.roundToInt().coerceIn(0, 100)
                                onSendCommand(
                                    "SET_SPEED",
                                    buildJsonObject {
                                        put("power", "ON")
                                        put("speed", pct)
                                        put("speedPercent", pct)
                                    },
                                    "Đặt tốc độ $pct%",
                                )
                            },
                        ) { Text("Gửi", fontSize = 12.sp) }
                    }
                }
            }

            if (device.isHeater()) {
                GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "Đặt nhiệt sưởi mục tiêu",
                        color = glass.textPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        listOf(28, 30, 32).forEach { deg ->
                            val isSelected = configTargetC == deg && isOn
                            FilterChip(
                                selected = isSelected,
                                enabled = !busy,
                                modifier = Modifier.weight(1f),
                                onClick = {
                                    onSendCommand(
                                        "SET_TARGET",
                                        buildJsonObject {
                                            put("power", "ON")
                                            put("targetC", deg)
                                        },
                                        "Đặt nhiệt sưởi ${deg}°C",
                                    )
                                },
                                label = { Text("${deg}°C", fontSize = 12.sp) },
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun buildCommandDetailSummary(desiredState: JsonObject?): String {
    if (desiredState == null || desiredState.isEmpty()) return ""
    val speed = desiredState["speed"]?.jsonPrimitive?.intOrNull
        ?: desiredState["speedPercent"]?.jsonPrimitive?.intOrNull
    val targetC = desiredState["targetC"]?.jsonPrimitive?.intOrNull
    return when {
        speed != null -> " ($speed%)"
        targetC != null -> " (${targetC}°C)"
        else -> ""
    }
}
