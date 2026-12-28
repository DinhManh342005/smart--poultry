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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.CreateFlockDailyRecordRequest
import vn.edu.smartpoultry.android.data.model.CreateFlockEventRequest
import vn.edu.smartpoultry.android.data.model.CreateFlockRequest
import vn.edu.smartpoultry.android.data.model.FlockDailyRecordDto
import vn.edu.smartpoultry.android.data.model.FlockDto
import vn.edu.smartpoultry.android.data.model.FlockEventDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.asReadableString
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.HousePillSelector
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.components.TabularValueText
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import java.time.Instant
import java.time.LocalDate
import java.util.Locale

@Composable
fun FlocksScreen(
    repository: PoultryRepository,
    houses: List<HouseDto>,
    selectedHouseId: String?,
    onSelectHouse: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()
    val canManage = repository.canControlDevices()

    var flocks by remember { mutableStateOf<List<FlockDto>>(emptyList()) }
    var selectedFlock by remember { mutableStateOf<FlockDto?>(null) }
    var dailyRecords by remember { mutableStateOf<List<FlockDailyRecordDto>>(emptyList()) }
    var events by remember { mutableStateOf<List<FlockEventDto>>(emptyList()) }

    var showCreateFlock by remember { mutableStateOf(false) }
    var newCode by remember { mutableStateOf("") }
    var newBreed by remember { mutableStateOf("Ross 308") }
    var newCount by remember { mutableStateOf("1000") }

    var dailyMortality by remember { mutableStateOf("0") }
    var dailyWeight by remember { mutableStateOf("") }
    var eventReason by remember { mutableStateOf("") }
    var eventQty by remember { mutableStateOf("1") }

    var busy by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun loadFlocks(houseId: String?) {
        scope.launch {
            error = null
            try {
                flocks = repository.listFlocks(houseId = houseId)
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được danh sách đàn nuôi"
            }
        }
    }

    fun loadFlockDetail(flock: FlockDto) {
        selectedFlock = flock
        scope.launch {
            dailyRecords = runCatching { repository.listFlockDailyRecords(flock.id) }.getOrDefault(emptyList())
            events = runCatching { repository.listFlockEvents(flock.id) }.getOrDefault(emptyList())
        }
    }

    LaunchedEffect(selectedHouseId) {
        selectedFlock = null
        loadFlocks(selectedHouseId)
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
                    Text("Quản lý Đàn nuôi", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("${flocks.size} lứa nuôi trong chuồng", color = glass.textMuted, fontSize = 12.sp)
                }
                Row {
                    if (canManage && !selectedHouseId.isNullOrBlank()) {
                        IconButton(onClick = { showCreateFlock = !showCreateFlock }) {
                            Icon(Icons.Rounded.Add, contentDescription = "Nhập đàn mới", tint = glass.primaryAccent)
                        }
                    }
                    IconButton(onClick = { loadFlocks(selectedHouseId) }) {
                        Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                    }
                }
            }
        }

        item {
            HousePillSelector(houses = houses, selectedHouseId = selectedHouseId, onSelect = onSelectHouse)
        }

        if (!feedback.isNullOrBlank()) {
            item { StatusBadge(text = feedback!!, tone = BadgeTone.NORMAL, modifier = Modifier.fillMaxWidth()) }
        }
        if (!error.isNullOrBlank()) {
            item { StatusBadge(text = error!!, tone = BadgeTone.CRITICAL, modifier = Modifier.fillMaxWidth()) }
        }

        if (showCreateFlock && canManage && !selectedHouseId.isNullOrBlank()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Tạo lứa nuôi mới", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                    OutlinedTextField(
                        value = newCode,
                        onValueChange = { newCode = it },
                        label = { Text("Mã đàn (vd: FLOCK_2026_01)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = newBreed,
                        onValueChange = { newBreed = it },
                        label = { Text("Giống gà") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = newCount,
                        onValueChange = { newCount = it },
                        label = { Text("Số lượng ban đầu (con)") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            enabled = !busy && newCode.isNotBlank(),
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                            onClick = {
                                scope.launch {
                                    busy = true
                                    error = null
                                    try {
                                        repository.createFlock(
                                            CreateFlockRequest(
                                                houseId = selectedHouseId,
                                                code = newCode.trim(),
                                                breedType = newBreed.trim().ifBlank { null },
                                                startDate = LocalDate.now().toString(),
                                                initialCount = newCount.toIntOrNull() ?: 1000,
                                            ),
                                        )
                                        feedback = "Đã tạo đàn ${newCode.trim()}"
                                        newCode = ""
                                        showCreateFlock = false
                                        loadFlocks(selectedHouseId)
                                    } catch (ex: Exception) {
                                        error = ex.message
                                    } finally {
                                        busy = false
                                    }
                                }
                            },
                        ) { Text("Tạo đàn") }
                        OutlinedButton(shape = RoundedCornerShape(999.dp), onClick = { showCreateFlock = false }) {
                            Text("Huỷ")
                        }
                    }
                }
            }
        }

        // Flock Detail Drawer/Panel
        selectedFlock?.let { flock ->
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Chi tiết · ${flock.code}", color = glass.primaryText, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        OutlinedButton(shape = RoundedCornerShape(999.dp), onClick = { selectedFlock = null }) {
                            Text("Đóng", fontSize = 11.sp)
                        }
                    }

                    // Add Daily Record
                    Text("Ghi nhật ký hôm nay (${LocalDate.now()})", color = glass.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = dailyMortality,
                            onValueChange = { dailyMortality = it },
                            label = { Text("Hao hụt") },
                            modifier = Modifier.weight(1f),
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        )
                        OutlinedTextField(
                            value = dailyWeight,
                            onValueChange = { dailyWeight = it },
                            label = { Text("Cân TB (kg)") },
                            modifier = Modifier.weight(1f),
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        )
                    }
                    Button(
                        enabled = !busy,
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                        onClick = {
                            scope.launch {
                                busy = true
                                error = null
                                try {
                                    val mort = dailyMortality.toIntOrNull() ?: 0
                                    repository.addFlockDailyRecord(
                                        flock.id,
                                        CreateFlockDailyRecordRequest(
                                            recordDate = LocalDate.now().toString(),
                                            currentCount = (flock.currentCount - mort).coerceAtLeast(0),
                                            averageWeight = dailyWeight.toDoubleOrNull(),
                                            mortalityCount = mort,
                                        ),
                                    )
                                    feedback = "Đã ghi nhật ký ngày cho ${flock.code}"
                                    loadFlockDetail(flock)
                                    loadFlocks(selectedHouseId)
                                } catch (ex: Exception) {
                                    error = ex.message
                                } finally {
                                    busy = false
                                }
                            }
                        },
                    ) { Text("Lưu nhật ký ngày", fontSize = 12.sp) }

                    // Add Flock Event
                    Text("Ghi sự kiện đàn (Điều trị / Hao hụt / Khác)", color = glass.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = eventQty,
                            onValueChange = { eventQty = it },
                            label = { Text("SL") },
                            modifier = Modifier.weight(0.35f),
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        )
                        OutlinedTextField(
                            value = eventReason,
                            onValueChange = { eventReason = it },
                            label = { Text("Lý do / mô tả") },
                            modifier = Modifier.weight(0.65f),
                            singleLine = true,
                        )
                    }
                    OutlinedButton(
                        enabled = !busy && eventReason.isNotBlank(),
                        shape = RoundedCornerShape(999.dp),
                        onClick = {
                            scope.launch {
                                busy = true
                                error = null
                                try {
                                    repository.addFlockEvent(
                                        flock.id,
                                        CreateFlockEventRequest(
                                            eventType = "OTHER",
                                            quantity = eventQty.toIntOrNull() ?: 1,
                                            occurredAt = Instant.now().toString(),
                                            reason = eventReason.trim(),
                                        ),
                                    )
                                    eventReason = ""
                                    feedback = "Đã ghi nhận sự kiện đàn"
                                    loadFlockDetail(flock)
                                } catch (ex: Exception) {
                                    error = ex.message
                                } finally {
                                    busy = false
                                }
                            }
                        },
                    ) { Text("Thêm sự kiện", fontSize = 12.sp) }

                    if (dailyRecords.isNotEmpty()) {
                        Text("Nhật ký gần đây (${dailyRecords.size})", color = glass.textMuted, fontSize = 12.sp)
                        dailyRecords.take(5).forEach { rec ->
                            GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                                Text(
                                    text = "${rec.recordDate} · Còn ${rec.currentCount} con · Chết ${rec.mortalityCount} · TB ${rec.averageWeight.asReadableString()} kg",
                                    color = glass.textPrimary,
                                    fontSize = 12.sp,
                                )
                            }
                        }
                    }

                    if (events.isNotEmpty()) {
                        Text("Sự kiện gần đây (${events.size})", color = glass.textMuted, fontSize = 12.sp)
                        events.take(5).forEach { ev ->
                            GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                                Text(
                                    text = "${Labels.flockEventType(ev.eventType)} (${ev.quantity}) · ${ev.reason ?: "—"}",
                                    color = glass.textPrimary,
                                    fontSize = 12.sp,
                                )
                            }
                        }
                    }
                }
            }
        }

        if (flocks.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Chưa có đàn nuôi nào cho chuồng này.", color = glass.textMuted)
                }
            }
        } else {
            items(flocks, key = { it.id }) { flock ->
                val survival = if (flock.initialCount > 0) {
                    (flock.currentCount.toDouble() / flock.initialCount.toDouble()) * 100.0
                } else {
                    100.0
                }
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(flock.code, color = glass.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(
                                text = "${flock.breedType ?: "Gà thịt"} · ${flock.ageInDays} ngày tuổi · ${Labels.flockStage(flock.developmentStage)}",
                                color = glass.textMuted,
                                fontSize = 12.sp,
                            )
                        }
                        StatusBadge(
                            text = Labels.flockStatus(flock.status),
                            tone = if (flock.status == "ACTIVE") BadgeTone.NORMAL else BadgeTone.NEUTRAL,
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GlassSubtile(modifier = Modifier.weight(1f)) {
                            Text("Hiện tại / Ban đầu", color = glass.textMuted, fontSize = 11.sp)
                            TabularValueText("${flock.currentCount} / ${flock.initialCount}", fontSize = 15.sp)
                        }
                        GlassSubtile(modifier = Modifier.weight(0.7f)) {
                            Text("Tỉ lệ sống", color = glass.textMuted, fontSize = 11.sp)
                            TabularValueText(String.format(Locale.US, "%.1f%%", survival), fontSize = 15.sp, color = glass.normal)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                            onClick = { loadFlockDetail(flock) },
                        ) { Text("Nhật ký & Sự kiện", fontSize = 12.sp) }
                        if (canManage && flock.status == "ACTIVE") {
                            OutlinedButton(
                                enabled = !busy,
                                shape = RoundedCornerShape(999.dp),
                                onClick = {
                                    scope.launch {
                                        busy = true
                                        try {
                                            repository.completeFlock(flock.id)
                                            feedback = "Đã xuất chuồng đàn ${flock.code}"
                                            loadFlocks(selectedHouseId)
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busy = false
                                        }
                                    }
                                },
                            ) { Text("Xuất chuồng", fontSize = 12.sp) }
                        }
                    }
                }
            }
        }
    }
}
