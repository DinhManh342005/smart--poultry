package vn.edu.smartpoultry.android.ui.screens

import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Info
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.ImageLoader
import coil3.compose.AsyncImage
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.AnalysisJobDto
import vn.edu.smartpoultry.android.data.model.AnalysisResultDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.MediaFileDto
import vn.edu.smartpoultry.android.data.model.RiskEvaluationDto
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

@Composable
fun CameraVisionScreen(
    repository: PoultryRepository,
    houses: List<HouseDto>,
    selectedHouseId: String?,
    onSelectHouse: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val imageLoader = remember(repository.okHttpClient) {
        ImageLoader.Builder(context)
            .components {
                add(OkHttpNetworkFetcherFactory(callFactory = { repository.okHttpClient }))
            }
            .build()
    }

    var mediaList by remember { mutableStateOf<List<MediaFileDto>>(emptyList()) }
    var activeJob by remember { mutableStateOf<AnalysisJobDto?>(null) }
    var activeResult by remember { mutableStateOf<AnalysisResultDto?>(null) }
    var riskResult by remember { mutableStateOf<RiskEvaluationDto?>(null) }
    var analyzingMediaId by remember { mutableStateOf<String?>(null) }
    var uploading by remember { mutableStateOf(false) }
    var evaluatingRisk by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load(houseId: String?) {
        if (repository.isStaffOnly() && houseId.isNullOrBlank()) {
            mediaList = emptyList()
            return
        }
        scope.launch {
            error = null
            try {
                mediaList = repository.listMedia(houseId = houseId)
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được danh sách ảnh/video"
            }
        }
    }

    val imagePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent(),
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            uploading = true
            error = null
            feedback = null
            try {
                val (bytes, filename, mimeType) = withContext(Dispatchers.IO) {
                    val cr = context.contentResolver
                    val mime = cr.getType(uri) ?: "image/jpeg"
                    val name = cr.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                        if (c.moveToFirst()) c.getString(0) else null
                    } ?: "camera_upload_${System.currentTimeMillis()}.jpg"
                    val data = cr.openInputStream(uri)?.use { it.readBytes() }
                        ?: throw IllegalStateException("Không đọc được dữ liệu ảnh")
                    Triple(data, name, mime)
                }
                val uploaded = repository.uploadMediaBytes(
                    bytes = bytes,
                    filename = filename,
                    mimeType = mimeType,
                    houseId = selectedHouseId,
                )
                feedback = "Đã tải lên ${uploaded.originalFilename ?: filename}"
                load(selectedHouseId)
            } catch (ex: Exception) {
                error = ex.message ?: "Tải ảnh lên thất bại"
            } finally {
                uploading = false
            }
        }
    }

    LaunchedEffect(selectedHouseId) {
        riskResult = null
        load(selectedHouseId)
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
                    Text("Camera AI & Insights", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("YOLO chicken_yolov11s_finetuned & Đánh giá rủi ro", color = glass.textMuted, fontSize = 11.sp)
                }
                IconButton(onClick = { load(selectedHouseId) }) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                }
            }
        }

        item {
            GlassNoticeBanner(
                title = "Lưu ý phạm vi đếm & nguồn dữ liệu",
                body = "Số cá thể phát hiện là số gà nhìn thấy trong khung hình camera, không đồng nhất với tổng sĩ số cả đàn. AI Vision không thay thế chẩn đoán thú y.",
                icon = Icons.Rounded.Info,
                accentColor = glass.cold,
                modifier = Modifier.fillMaxWidth(),
            )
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

        // Quick actions: Upload Image + AI Risk Evaluation
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Button(
                    enabled = !uploading && !selectedHouseId.isNullOrBlank(),
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                    onClick = { imagePicker.launch("image/*") },
                ) {
                    Text(if (uploading) "Đang tải lên…" else "Tải ảnh chuồng", fontSize = 12.sp)
                }
                OutlinedButton(
                    enabled = !evaluatingRisk && !selectedHouseId.isNullOrBlank(),
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(999.dp),
                    onClick = {
                        if (selectedHouseId.isNullOrBlank()) return@OutlinedButton
                        scope.launch {
                            evaluatingRisk = true
                            error = null
                            try {
                                riskResult = repository.evaluateHouseRisk(selectedHouseId)
                            } catch (ex: Exception) {
                                error = ex.message ?: "Không thể đánh giá rủi ro AI"
                            } finally {
                                evaluatingRisk = false
                            }
                        }
                    },
                ) {
                    Text(if (evaluatingRisk) "Đang đánh giá…" else "Đánh giá rủi ro AI", fontSize = 12.sp)
                }
            }
        }

        // AI Insights — Risk Evaluation Result
        riskResult?.let { risk ->
            item {
                val riskTone = when (risk.level.uppercase()) {
                    "LOW" -> BadgeTone.NORMAL
                    "MEDIUM" -> BadgeTone.WARNING
                    "HIGH", "CRITICAL" -> BadgeTone.CRITICAL
                    else -> BadgeTone.COLD
                }
                GlassSpotlightCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("AI Insights · Điểm rủi ro chuồng", color = glass.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            val meta = listOfNotNull(
                                risk.flockStage?.let { Labels.flockStage(it) },
                                risk.flockAgeDays?.let { "$it ngày tuổi" },
                                risk.modelName,
                            ).joinToString(" · ")
                            if (meta.isNotBlank()) {
                                Text(meta, color = glass.textMuted, fontSize = 11.sp)
                            }
                        }
                        StatusBadge(text = "Rủi ro: ${Labels.riskLevel(risk.level)}", tone = riskTone)
                    }

                    if (risk.evidence.isNotEmpty()) {
                        Text("Bằng chứng cảm biến:", color = glass.textMuted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        risk.evidence.forEach { ev ->
                            val msg = ev["summary"]?.jsonPrimitive?.contentOrNull
                                ?: ev["message"]?.jsonPrimitive?.contentOrNull
                                ?: ev.toString()
                            Text("• $msg", color = glass.textPrimary, fontSize = 12.sp)
                        }
                    }

                    if (risk.recommendations.isNotEmpty()) {
                        Text("Khuyến nghị AI:", color = glass.warmHighlight, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        risk.recommendations.forEach { rec ->
                            val msg = rec["summary"]?.jsonPrimitive?.contentOrNull
                                ?: rec["message"]?.jsonPrimitive?.contentOrNull
                                ?: rec["actionCode"]?.jsonPrimitive?.contentOrNull
                                ?: rec.toString()
                            Text("→ $msg", color = glass.textPrimary, fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        // YOLO Analysis Job Result
        activeJob?.let { job ->
            item {
                val tone = when (job.status.uppercase()) {
                    "SUCCEEDED", "COMPLETED" -> BadgeTone.NORMAL
                    "FAILED" -> BadgeTone.CRITICAL
                    else -> BadgeTone.ATTENTION
                }
                val resultObj = activeResult?.result
                val detectionCount = resultObj?.get("detections")?.jsonArray?.size
                    ?: resultObj?.get("countPerFrame")?.jsonArray?.firstOrNull()?.jsonPrimitive?.intOrNull
                val clusterCount = resultObj?.get("denseClusters")?.jsonArray?.size

                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Kết quả YOLO / DBSCAN", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                            Text(
                                text = job.modelName ?: "chicken_yolov11s_finetuned",
                                color = glass.textMuted,
                                fontSize = 11.sp,
                            )
                        }
                        StatusBadge(text = Labels.analysisStatus(job.status), tone = tone)
                    }
                    if (detectionCount != null || clusterCount != null) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            GlassSubtile(modifier = Modifier.weight(1f)) {
                                Text("Số gà nhận diện", color = glass.textMuted, fontSize = 11.sp)
                                TabularValueText((detectionCount ?: 0).toString(), fontSize = 20.sp)
                            }
                            GlassSubtile(modifier = Modifier.weight(1f)) {
                                Text("Cụm tụ đàn (DBSCAN)", color = glass.textMuted, fontSize = 11.sp)
                                TabularValueText(
                                    text = (clusterCount ?: 0).toString(),
                                    fontSize = 20.sp,
                                    color = if ((clusterCount ?: 0) > 0) glass.critical else glass.normal,
                                )
                            }
                        }
                    }
                    job.effectiveError()?.takeIf { it.isNotBlank() }?.let { errText ->
                        Text(errText, color = glass.critical, fontSize = 12.sp)
                    }
                }
            }
        }

        if (mediaList.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Chưa có ảnh/video nào được tải lên cho chuồng này.", color = glass.textMuted)
                }
            }
        } else {
            items(mediaList, key = { it.id }) { media ->
                val uploadStatus = media.effectiveStatus()
                val isReady = uploadStatus == "READY"
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = media.originalFilename ?: media.id.take(12),
                            color = glass.textPrimary,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 14.sp,
                        )
                        StatusBadge(
                            text = Labels.mediaUploadStatus(uploadStatus),
                            tone = when (uploadStatus) {
                                "READY" -> BadgeTone.NORMAL
                                "FAILED" -> BadgeTone.CRITICAL
                                else -> BadgeTone.ATTENTION
                            },
                        )
                    }

                    // Only fetch /content for READY media (never trigger 422 on PENDING/FAILED)
                    if (isReady && media.mediaType.equals("IMAGE", ignoreCase = true)) {
                        val boxesForMedia = if (activeJob?.mediaId == media.id) {
                            activeResult?.result?.get("detections")?.jsonArray.orEmpty()
                        } else {
                            emptyList()
                        }
                        androidx.compose.foundation.layout.Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(190.dp)
                                .clip(RoundedCornerShape(14.dp)),
                        ) {
                            AsyncImage(
                                model = repository.mediaContentUrl(media.id),
                                contentDescription = media.originalFilename ?: "Ảnh chuồng gà",
                                imageLoader = imageLoader,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize(),
                            )
                            if (boxesForMedia.isNotEmpty()) {
                                androidx.compose.foundation.Canvas(modifier = Modifier.fillMaxSize()) {
                                    boxesForMedia.forEach { elem ->
                                        val obj = elem as? kotlinx.serialization.json.JsonObject ?: return@forEach
                                        val bbox = obj["bbox"] as? kotlinx.serialization.json.JsonObject ?: return@forEach
                                        val x = (bbox["x"] as? kotlinx.serialization.json.JsonPrimitive)?.content?.toFloatOrNull() ?: return@forEach
                                        val y = (bbox["y"] as? kotlinx.serialization.json.JsonPrimitive)?.content?.toFloatOrNull() ?: return@forEach
                                        val w = (bbox["w"] as? kotlinx.serialization.json.JsonPrimitive)?.content?.toFloatOrNull() ?: return@forEach
                                        val h = (bbox["h"] as? kotlinx.serialization.json.JsonPrimitive)?.content?.toFloatOrNull() ?: return@forEach
                                        val left = (x - w / 2f).coerceIn(0f, 1f) * size.width
                                        val top = (y - h / 2f).coerceIn(0f, 1f) * size.height
                                        drawRect(
                                            color = Color(0xFFF59E0B),
                                            topLeft = androidx.compose.ui.geometry.Offset(left, top),
                                            size = androidx.compose.ui.geometry.Size(w * size.width, h * size.height),
                                            style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2.dp.toPx()),
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (isReady) {
                        Button(
                            enabled = analyzingMediaId == null,
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                            onClick = {
                                scope.launch {
                                    analyzingMediaId = media.id
                                    error = null
                                    activeResult = null
                                    try {
                                        val created = repository.createVisionJob(
                                            mediaId = media.id,
                                            taskType = "DETECTION",
                                            modelName = "chicken_yolov11s_finetuned",
                                        )
                                        var polled = repository.getAnalysisJob(created.jobId)
                                        activeJob = polled
                                        repeat(25) {
                                            if (polled.status.uppercase() in setOf("SUCCEEDED", "COMPLETED", "FAILED")) {
                                                return@repeat
                                            }
                                            delay(1000)
                                            polled = repository.getAnalysisJob(created.jobId)
                                            activeJob = polled
                                        }
                                        if (polled.status.uppercase() in setOf("SUCCEEDED", "COMPLETED")) {
                                            activeResult = repository.getAnalysisResult(created.jobId)
                                        }
                                    } catch (ex: Exception) {
                                        error = ex.message
                                    } finally {
                                        analyzingMediaId = null
                                    }
                                }
                            },
                        ) {
                            Text(if (analyzingMediaId == media.id) "Đang phân tích YOLO…" else "Phân tích AI (YOLO)")
                        }
                    }
                }
            }
        }
    }
}
