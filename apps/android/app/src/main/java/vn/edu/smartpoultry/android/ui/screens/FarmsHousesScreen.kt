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
import vn.edu.smartpoultry.android.data.model.FarmDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.HouseThresholdDto
import vn.edu.smartpoultry.android.data.model.UpsertHouseThresholdRequest
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors

@Composable
fun FarmsHousesScreen(
    repository: PoultryRepository,
    onHousesChanged: () -> Unit,
    onOpenHouseIot: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()
    val canManage = repository.canControlDevices()

    var farms by remember { mutableStateOf<List<FarmDto>>(emptyList()) }
    var houses by remember { mutableStateOf<List<HouseDto>>(emptyList()) }
    var selectedThresholdHouse by remember { mutableStateOf<HouseDto?>(null) }
    var thresholds by remember { mutableStateOf<List<HouseThresholdDto>>(emptyList()) }
    var showCreateHouse by remember { mutableStateOf(false) }

    var houseCode by remember { mutableStateOf("") }
    var houseName by remember { mutableStateOf("") }
    var houseCapacity by remember { mutableStateOf("2000") }

    var tempMin by remember { mutableStateOf("22") }
    var tempMax by remember { mutableStateOf("30") }
    var humMin by remember { mutableStateOf("50") }
    var humMax by remember { mutableStateOf("75") }
    var aqMax by remember { mutableStateOf("25") }

    var busy by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load() {
        scope.launch {
            error = null
            try {
                farms = runCatching { repository.listFarms() }.getOrDefault(emptyList())
                houses = repository.listHouses()
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được danh sách trang trại & chuồng"
            }
        }
    }

    fun openThresholds(house: HouseDto) {
        selectedThresholdHouse = house
        scope.launch {
            runCatching { repository.getHouseThresholds(house.id) }.onSuccess { list ->
                thresholds = list
                list.firstOrNull { it.metric == "TEMPERATURE" }?.let { t ->
                    t.minNormalValue()?.let { tempMin = it.toString() }
                    t.maxNormalValue()?.let { tempMax = it.toString() }
                }
                list.firstOrNull { it.metric == "HUMIDITY" }?.let { t ->
                    t.minNormalValue()?.let { humMin = it.toString() }
                    t.maxNormalValue()?.let { humMax = it.toString() }
                }
                list.firstOrNull { it.metric == "AIR_QUALITY" || it.metric == "NH3" }?.let { t ->
                    t.maxNormalValue()?.let { aqMax = it.toString() }
                }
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
                    Text("Trang trại & Chuồng", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("${farms.size} trang trại · ${houses.size} chuồng", color = glass.textMuted, fontSize = 12.sp)
                }
                Row {
                    if (canManage && farms.isNotEmpty()) {
                        IconButton(onClick = { showCreateHouse = !showCreateHouse }) {
                            Icon(Icons.Rounded.Add, contentDescription = "Tạo chuồng", tint = glass.primaryAccent)
                        }
                    }
                    IconButton(onClick = { load() }) {
                        Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                    }
                }
            }
        }

        if (!feedback.isNullOrBlank()) {
            item { StatusBadge(text = feedback!!, tone = BadgeTone.NORMAL, modifier = Modifier.fillMaxWidth()) }
        }
        if (!error.isNullOrBlank()) {
            item { StatusBadge(text = error!!, tone = BadgeTone.CRITICAL, modifier = Modifier.fillMaxWidth()) }
        }

        if (showCreateHouse && canManage && farms.isNotEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Tạo chuồng mới (${farms.first().name})", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                    OutlinedTextField(
                        value = houseCode,
                        onValueChange = { houseCode = it },
                        label = { Text("Mã chuồng (vd: HOUSE_03)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = houseName,
                        onValueChange = { houseName = it },
                        label = { Text("Tên chuồng") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = houseCapacity,
                        onValueChange = { houseCapacity = it },
                        label = { Text("Sức chứa (con)") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            enabled = !busy && houseCode.isNotBlank() && houseName.isNotBlank(),
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                            onClick = {
                                scope.launch {
                                    busy = true
                                    error = null
                                    try {
                                        repository.createHouse(
                                            farmId = farms.first().id,
                                            code = houseCode.trim(),
                                            name = houseName.trim(),
                                            capacity = houseCapacity.toIntOrNull() ?: 2000,
                                        )
                                        feedback = "Đã tạo chuồng ${houseName.trim()}"
                                        houseCode = ""
                                        houseName = ""
                                        showCreateHouse = false
                                        load()
                                        onHousesChanged()
                                    } catch (ex: Exception) {
                                        error = ex.message
                                    } finally {
                                        busy = false
                                    }
                                }
                            },
                        ) { Text("Lưu chuồng") }
                        OutlinedButton(
                            shape = RoundedCornerShape(999.dp),
                            onClick = { showCreateHouse = false },
                        ) { Text("Huỷ") }
                    }
                }
            }
        }

        if (farms.isNotEmpty()) {
            item {
                Text("Danh sách trang trại (${farms.size})", color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
            }
            items(farms, key = { it.id }) { farm ->
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${farm.code} · ${farm.name}", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                            if (!farm.address.isNullOrBlank()) {
                                Text(farm.address, color = glass.textMuted, fontSize = 12.sp)
                            }
                        }
                        StatusBadge(text = farm.status, tone = BadgeTone.NORMAL)
                    }
                }
            }
        }

        selectedThresholdHouse?.let { thHouse ->
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "Cấu hình ngưỡng · ${thHouse.code}",
                        color = glass.primaryText,
                        fontWeight = FontWeight.Bold,
                    )
                    if (thresholds.isNotEmpty()) {
                        thresholds.forEach { t ->
                            GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                                Text(
                                    text = "${Labels.metric(t.metric)}: chuẩn ${t.minNormalValue() ?: "—"} – ${t.maxNormalValue() ?: "—"} ${Labels.metricUnit(t.metric, t.unit)}",
                                    color = glass.textPrimary,
                                    fontSize = 12.sp,
                                )
                            }
                        }
                    }
                    if (canManage) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = tempMin,
                                onValueChange = { tempMin = it },
                                label = { Text("Nhiệt min (°C)") },
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                            )
                            OutlinedTextField(
                                value = tempMax,
                                onValueChange = { tempMax = it },
                                label = { Text("Nhiệt max (°C)") },
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = humMin,
                                onValueChange = { humMin = it },
                                label = { Text("Ẩm min (%)") },
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                            )
                            OutlinedTextField(
                                value = humMax,
                                onValueChange = { humMax = it },
                                label = { Text("Ẩm max (%)") },
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                            )
                        }
                        OutlinedTextField(
                            value = aqMax,
                            onValueChange = { aqMax = it },
                            label = { Text("Không khí / NH₃ max") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                enabled = !busy,
                                shape = RoundedCornerShape(999.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                                onClick = {
                                    scope.launch {
                                        busy = true
                                        error = null
                                        try {
                                            val tMin = tempMin.toDoubleOrNull() ?: 22.0
                                            val tMax = tempMax.toDoubleOrNull() ?: 30.0
                                            val hMin = humMin.toDoubleOrNull() ?: 50.0
                                            val hMax = humMax.toDoubleOrNull() ?: 75.0
                                            val aMax = aqMax.toDoubleOrNull() ?: 25.0
                                            thresholds = repository.upsertHouseThresholds(
                                                houseId = thHouse.id,
                                                thresholds = listOf(
                                                    UpsertHouseThresholdRequest("TEMPERATURE", tMin, tMax, tMin - 3, tMax + 3, tMin - 6, tMax + 6, "°C"),
                                                    UpsertHouseThresholdRequest("HUMIDITY", hMin, hMax, hMin - 10, hMax + 10, 20.0, 95.0, "%"),
                                                    UpsertHouseThresholdRequest("AIR_QUALITY", 0.0, aMax, 0.0, aMax + 15, 0.0, aMax + 35, "AQI"),
                                                ),
                                            )
                                            feedback = "Đã lưu ngưỡng cho ${thHouse.code}"
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busy = false
                                        }
                                    }
                                },
                            ) { Text("Lưu ngưỡng") }
                            OutlinedButton(
                                shape = RoundedCornerShape(999.dp),
                                onClick = { selectedThresholdHouse = null },
                            ) { Text("Đóng") }
                        }
                    } else {
                        OutlinedButton(onClick = { selectedThresholdHouse = null }) { Text("Đóng") }
                    }
                }
            }
        }

        item {
            Text("Danh sách chuồng (${houses.size})", color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
        }
        items(houses, key = { it.id }) { house ->
            GlassCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("${house.code} · ${house.name}", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                        Text("Sức chứa: ${house.capacity} con", color = glass.textMuted, fontSize = 12.sp)
                    }
                    StatusBadge(text = house.status, tone = BadgeTone.NORMAL)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        shape = RoundedCornerShape(999.dp),
                        onClick = { openThresholds(house) },
                    ) { Text("Ngưỡng cảnh báo", fontSize = 12.sp) }
                    Button(
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                        onClick = { onOpenHouseIot(house.id) },
                    ) { Text("Xem IoT", fontSize = 12.sp) }
                }
            }
        }
    }
}
