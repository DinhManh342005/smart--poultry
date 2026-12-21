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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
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
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.AnalysisJobDto
import vn.edu.smartpoultry.android.data.model.AnalysisResultDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.MediaFileDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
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
    var analyzingMediaId by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load(houseId: String?) {
        scope.launch {
            error = null
            try {
                mediaList = repository.listMedia(houseId = houseId)
            } catch (ex: Exception) {
                error = ex.message ?: "Không tải được danh sách ảnh/video"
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
                Text("Camera & AI Vision", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                IconButton(onClick = { load(selectedHouseId) }) {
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
                        Text("Kết quả phân tích YOLO / DBSCAN", color = glass.textPrimary, fontWeight = FontWeight.Bold)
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
                                    color = if ((clusterCount ?: 0) > 0) glass.attention else glass.normal,
                                )
                            }
                        }
                    }
                    if (!job.errorMessage.isNullOrBlank()) {
                        Text(job.errorMessage, color = glass.critical, fontSize = 12.sp)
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
                val uploadStatus = media.uploadStatus?.uppercase() ?: "READY"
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
                        AsyncImage(
                            model = repository.mediaContentUrl(media.id),
                            contentDescription = media.originalFilename ?: "Ảnh chuồng gà",
                            imageLoader = imageLoader,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(180.dp)
                                .clip(RoundedCornerShape(14.dp)),
                        )
                    }

                    if (isReady) {
                        Button(
                            enabled = analyzingMediaId == null,
                            colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                            onClick = {
                                scope.launch {
                                    analyzingMediaId = media.id
                                    error = null
                                    activeResult = null
                                    try {
                                        val created = repository.createVisionJob(media.id)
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
                            Text(if (analyzingMediaId == media.id) "Đang phân tích AI…" else "Phân tích AI (YOLO)")
                        }
                    }
                }
            }
        }
    }
}
