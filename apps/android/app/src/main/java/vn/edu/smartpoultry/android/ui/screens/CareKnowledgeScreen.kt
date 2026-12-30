package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.CareScheduleDto
import vn.edu.smartpoultry.android.data.model.CompleteCareScheduleRequest
import vn.edu.smartpoultry.android.data.model.CreateFeedRecordRequest
import vn.edu.smartpoultry.android.data.model.CreateVaccinationRequest
import vn.edu.smartpoultry.android.data.model.CreateWaterRecordRequest
import vn.edu.smartpoultry.android.data.model.FeedRecordDto
import vn.edu.smartpoultry.android.data.model.FlockDto
import vn.edu.smartpoultry.android.data.model.KnowledgeArticleDto
import vn.edu.smartpoultry.android.data.model.VaccinationDto
import vn.edu.smartpoultry.android.data.model.WaterRecordDto
import vn.edu.smartpoultry.android.data.model.asReadableString
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassNoticeBanner
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import java.time.Instant
import java.time.LocalDate

private enum class CareSubTab(val label: String) {
    FEED_WATER("Thức ăn & Nước"),
    SCHEDULES("Lịch chăm sóc"),
    VACCINES("Vắc-xin"),
    KNOWLEDGE("Tri thức"),
}

@Composable
fun CareKnowledgeScreen(
    repository: PoultryRepository,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()

    var subTab by remember { mutableStateOf(CareSubTab.FEED_WATER) }
    var flocks by remember { mutableStateOf<List<FlockDto>>(emptyList()) }
    var selectedFlockId by remember { mutableStateOf<String?>(null) }

    var feedRecords by remember { mutableStateOf<List<FeedRecordDto>>(emptyList()) }
    var waterRecords by remember { mutableStateOf<List<WaterRecordDto>>(emptyList()) }
    var schedules by remember { mutableStateOf<List<CareScheduleDto>>(emptyList()) }
    var vaccinations by remember { mutableStateOf<List<VaccinationDto>>(emptyList()) }
    var articles by remember { mutableStateOf<List<KnowledgeArticleDto>>(emptyList()) }
    var expandedArticleId by remember { mutableStateOf<String?>(null) }

    var feedAmount by remember { mutableStateOf("25") }
    var waterAmount by remember { mutableStateOf("50") }
    var vaccineName by remember { mutableStateOf("") }
    var vaccineDosage by remember { mutableStateOf("1 liều/con") }

    var busy by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun loadFlockCare(flockId: String) {
        scope.launch {
            feedRecords = runCatching { repository.listFeedRecords(flockId) }.getOrDefault(emptyList())
            waterRecords = runCatching { repository.listWaterRecords(flockId) }.getOrDefault(emptyList())
            schedules = runCatching { repository.listCareSchedules(flockId) }.getOrDefault(emptyList())
            vaccinations = runCatching { repository.listVaccinations(flockId) }.getOrDefault(emptyList())
        }
    }

    fun loadAll() {
        scope.launch {
            error = null
            try {
                flocks = repository.listFlocks(status = "ACTIVE")
                if (selectedFlockId == null && flocks.isNotEmpty()) {
                    selectedFlockId = flocks.first().id
                }
                selectedFlockId?.let { loadFlockCare(it) }
                articles = runCatching { repository.listKnowledgeArticles() }.getOrDefault(emptyList())
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được dữ liệu chăm sóc & tri thức"
            }
        }
    }

    LaunchedEffect(Unit) { loadAll() }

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
                    Text("Chăm sóc & Tri thức", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("Thức ăn, nước uống, lịch tiêm & hướng dẫn chăn nuôi", color = glass.textMuted, fontSize = 11.sp)
                }
                IconButton(onClick = { loadAll() }) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                }
            }
        }

        item {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
            ) {
                CareSubTab.entries.forEach { tab ->
                    FilterChip(
                        selected = subTab == tab,
                        onClick = { subTab = tab },
                        label = { Text(tab.label, fontSize = 12.sp, maxLines = 1) },
                    )
                }
            }
        }

        if (subTab != CareSubTab.KNOWLEDGE && flocks.isNotEmpty()) {
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    flocks.take(4).forEach { flock ->
                        FilterChip(
                            selected = selectedFlockId == flock.id,
                            onClick = {
                                selectedFlockId = flock.id
                                loadFlockCare(flock.id)
                            },
                            label = { Text(flock.code, fontSize = 12.sp) },
                        )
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

        when (subTab) {
            CareSubTab.FEED_WATER -> {
                if (!selectedFlockId.isNullOrBlank()) {
                    item {
                        GlassCard(modifier = Modifier.fillMaxWidth()) {
                            Text("Ghi nhận nhanh hôm nay (${LocalDate.now()})", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                OutlinedTextField(
                                    value = feedAmount,
                                    onValueChange = { feedAmount = it },
                                    label = { Text("Cám (kg)") },
                                    modifier = Modifier.weight(1f),
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                )
                                Button(
                                    enabled = !busy,
                                    shape = RoundedCornerShape(999.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                                    onClick = {
                                        scope.launch {
                                            busy = true
                                            try {
                                                repository.addFeedRecord(
                                                    selectedFlockId!!,
                                                    CreateFeedRecordRequest(LocalDate.now().toString(), feedAmount.toDoubleOrNull() ?: 25.0),
                                                )
                                                feedback = "Đã ghi nhận thức ăn"
                                                loadFlockCare(selectedFlockId!!)
                                            } catch (ex: Exception) {
                                                error = ex.message
                                            } finally {
                                                busy = false
                                            }
                                        }
                                    },
                                ) { Text("Ghi cám") }
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                OutlinedTextField(
                                    value = waterAmount,
                                    onValueChange = { waterAmount = it },
                                    label = { Text("Nước (lít)") },
                                    modifier = Modifier.weight(1f),
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                )
                                OutlinedButton(
                                    enabled = !busy,
                                    shape = RoundedCornerShape(999.dp),
                                    onClick = {
                                        scope.launch {
                                            busy = true
                                            try {
                                                repository.addWaterRecord(
                                                    selectedFlockId!!,
                                                    CreateWaterRecordRequest(LocalDate.now().toString(), waterAmount.toDoubleOrNull() ?: 50.0),
                                                )
                                                feedback = "Đã ghi nhận nước uống"
                                                loadFlockCare(selectedFlockId!!)
                                            } catch (ex: Exception) {
                                                error = ex.message
                                            } finally {
                                                busy = false
                                            }
                                        }
                                    },
                                ) { Text("Ghi nước") }
                            }
                        }
                    }
                }
                item { Text("Lịch sử thức ăn (${feedRecords.size})", color = glass.textPrimary, fontWeight = FontWeight.SemiBold) }
                items(feedRecords.take(8), key = { it.id }) { rec ->
                    GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                        Text("${rec.recordDate} · ${rec.amount.asReadableString()} ${rec.unit ?: "kg"}", color = glass.textPrimary, fontWeight = FontWeight.Medium)
                    }
                }
                item { Text("Lịch sử nước uống (${waterRecords.size})", color = glass.textPrimary, fontWeight = FontWeight.SemiBold) }
                items(waterRecords.take(8), key = { it.id }) { rec ->
                    GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                        Text("${rec.recordDate} · ${rec.amount.asReadableString()} ${rec.unit ?: "L"}", color = glass.textPrimary, fontWeight = FontWeight.Medium)
                    }
                }
            }

            CareSubTab.SCHEDULES -> {
                if (schedules.isEmpty()) {
                    item { GlassCard(modifier = Modifier.fillMaxWidth()) { Text("Chưa có lịch chăm sóc cho đàn này.", color = glass.textMuted) } }
                } else {
                    items(schedules, key = { it.id }) { sched ->
                        GlassCard(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(sched.title, color = glass.textPrimary, fontWeight = FontWeight.Bold)
                                    Text("${Labels.careType(sched.type)} · ${sched.scheduledAt}", color = glass.textMuted, fontSize = 11.sp)
                                }
                                StatusBadge(
                                    text = Labels.careScheduleStatus(sched.status),
                                    tone = when (sched.status) {
                                        "COMPLETED" -> BadgeTone.NORMAL
                                        "OVERDUE" -> BadgeTone.CRITICAL
                                        else -> BadgeTone.ATTENTION
                                    },
                                )
                            }
                            if (sched.status != "COMPLETED") {
                                Button(
                                    enabled = !busy,
                                    shape = RoundedCornerShape(999.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                                    onClick = {
                                        scope.launch {
                                            busy = true
                                            try {
                                                repository.completeCareSchedule(
                                                    sched.id,
                                                    CompleteCareScheduleRequest(completedAt = Instant.now().toString(), result = "SUCCESS"),
                                                )
                                                feedback = "Đã hoàn thành: ${sched.title}"
                                                selectedFlockId?.let { loadFlockCare(it) }
                                            } catch (ex: Exception) {
                                                error = ex.message
                                            } finally {
                                                busy = false
                                            }
                                        }
                                    },
                                ) { Text("Đánh dấu hoàn thành", fontSize = 12.sp) }
                            }
                        }
                    }
                }
            }

            CareSubTab.VACCINES -> {
                if (!selectedFlockId.isNullOrBlank()) {
                    item {
                        GlassCard(modifier = Modifier.fillMaxWidth()) {
                            Text("Ghi nhận tiêm vắc-xin", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                            OutlinedTextField(
                                value = vaccineName,
                                onValueChange = { vaccineName = it },
                                label = { Text("Tên vắc-xin (vd: Gumboro đợt 1)") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                            )
                            OutlinedTextField(
                                value = vaccineDosage,
                                onValueChange = { vaccineDosage = it },
                                label = { Text("Liều lượng") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                            )
                            Button(
                                enabled = !busy && vaccineName.isNotBlank(),
                                shape = RoundedCornerShape(999.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                                onClick = {
                                    scope.launch {
                                        busy = true
                                        try {
                                            repository.addVaccination(
                                                selectedFlockId!!,
                                                CreateVaccinationRequest(
                                                    vaccineName = vaccineName.trim(),
                                                    administeredAt = Instant.now().toString(),
                                                    dosage = vaccineDosage.trim(),
                                                ),
                                            )
                                            vaccineName = ""
                                            feedback = "Đã lưu lịch sử tiêm vắc-xin"
                                            loadFlockCare(selectedFlockId!!)
                                        } catch (ex: Exception) {
                                            error = ex.message
                                        } finally {
                                            busy = false
                                        }
                                    }
                                },
                            ) { Text("Lưu mũi tiêm") }
                        }
                    }
                }
                items(vaccinations, key = { it.id }) { vac ->
                    GlassCard(modifier = Modifier.fillMaxWidth()) {
                        Text(vac.vaccineName, color = glass.textPrimary, fontWeight = FontWeight.Bold)
                        Text(
                            text = "${Labels.vaccinationRoute(vac.route)} · ${vac.dosage ?: "—"} · ${vac.administeredAt}",
                            color = glass.textMuted,
                            fontSize = 12.sp,
                        )
                    }
                }
            }

            CareSubTab.KNOWLEDGE -> {
                item {
                    GlassNoticeBanner(
                        title = "Tài liệu tham khảo kỹ thuật",
                        body = "Các quy trình trong thư viện dùng để hỗ trợ vận hành chuồng trại, không thay thế chỉ định điều trị của bác sĩ thú y.",
                        icon = Icons.Rounded.Info,
                        accentColor = glass.cold,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                if (articles.isEmpty()) {
                    item { GlassCard(modifier = Modifier.fillMaxWidth()) { Text("Chưa có bài viết tri thức nào.", color = glass.textMuted) } }
                } else {
                    items(articles, key = { it.id }) { art ->
                        val expanded = expandedArticleId == art.id
                        GlassCard(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                StatusBadge(text = Labels.knowledgeCategory(art.category), tone = BadgeTone.COLD)
                                StatusBadge(text = "Tham khảo", tone = BadgeTone.NEUTRAL)
                            }
                            Text(art.title, color = glass.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(
                                text = if (expanded) art.content else art.content.take(140) + if (art.content.length > 140) "…" else "",
                                color = glass.textMuted,
                                fontSize = 12.sp,
                            )
                            OutlinedButton(
                                shape = RoundedCornerShape(999.dp),
                                onClick = { expandedArticleId = if (expanded) null else art.id },
                            ) { Text(if (expanded) "Thu gọn" else "Đọc chi tiết", fontSize = 12.sp) }
                        }
                    }
                }
            }
        }
    }
}
