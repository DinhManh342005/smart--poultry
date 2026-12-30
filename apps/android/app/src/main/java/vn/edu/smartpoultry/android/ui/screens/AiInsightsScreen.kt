package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonPrimitive
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.model.AnomalyDto
import vn.edu.smartpoultry.android.data.model.ForecastDto
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.model.RiskEvaluationDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.EnvironmentLineChart
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassNoticeBanner
import vn.edu.smartpoultry.android.ui.components.GlassSpotlightCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.HousePillSelector
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.components.TabularValueText
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import java.util.Locale

@Composable
fun AiInsightsScreen(
    repository: PoultryRepository,
    houses: List<HouseDto>,
    selectedHouseId: String?,
    onSelectHouse: (String) -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()

    var metric by remember { mutableStateOf("TEMPERATURE") }
    var horizonMinutes by remember { mutableIntStateOf(60) }

    var risk by remember { mutableStateOf<RiskEvaluationDto?>(null) }
    var forecast by remember { mutableStateOf<ForecastDto?>(null) }
    var anomaly by remember { mutableStateOf<AnomalyDto?>(null) }

    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Column(modifier = Modifier.padding(top = 8.dp)) {
                Text("AI Insights & Dự báo", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Text("Đánh giá rủi ro, dự báo chuỗi thời gian & phát hiện bất thường", color = glass.textMuted, fontSize = 12.sp)
            }
        }

        item {
            GlassNoticeBanner(
                title = "Hỗ trợ quyết định vận hành — Không phải chẩn đoán thú y",
                body = "AI chỉ tạo cảnh báo và đề xuất tham khảo; mọi lệnh điều khiển đều cần quản lý duyệt ở trang Điều khiển.",
                icon = Icons.Rounded.Shield,
                accentColor = glass.cold,
                badgeText = "Tham khảo",
                badgeTone = BadgeTone.COLD,
                modifier = Modifier.fillMaxWidth(),
            )
        }

        item {
            HousePillSelector(houses = houses, selectedHouseId = selectedHouseId, onSelect = onSelectHouse)
        }

        if (!error.isNullOrBlank()) {
            item { StatusBadge(text = error!!, tone = BadgeTone.CRITICAL, modifier = Modifier.fillMaxWidth()) }
        }

        // 1. Holistic Risk Evaluation
        item {
            GlassSpotlightCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("1. Đánh giá rủi ro tổng hợp", color = glass.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    risk?.let { r ->
                        StatusBadge(
                            text = Labels.riskLevel(r.level),
                            tone = when (r.level.uppercase()) {
                                "LOW" -> BadgeTone.NORMAL
                                "MEDIUM" -> BadgeTone.WARNING
                                else -> BadgeTone.CRITICAL
                            },
                        )
                    }
                }
                Button(
                    enabled = !busy && !selectedHouseId.isNullOrBlank(),
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                    onClick = {
                        scope.launch {
                            busy = true
                            error = null
                            try {
                                risk = repository.evaluateHouseRisk(selectedHouseId!!)
                            } catch (ex: Exception) {
                                error = ex.message
                            } finally {
                                busy = false
                            }
                        }
                    },
                ) { Text(if (busy) "Đang chạy AI…" else "Chạy đánh giá rủi ro") }

                risk?.let { r ->
                    if (r.evidence.isNotEmpty()) {
                        Text("Bằng chứng:", color = glass.textMuted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        r.evidence.forEach { ev ->
                            val msg = ev["summary"]?.jsonPrimitive?.contentOrNull ?: ev.toString()
                            Text("• $msg", color = glass.textPrimary, fontSize = 12.sp)
                        }
                    }
                    if (r.recommendations.isNotEmpty()) {
                        Text("Khuyến nghị:", color = glass.warmHighlight, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        r.recommendations.forEach { rec ->
                            val msg = rec["summary"]?.jsonPrimitive?.contentOrNull
                                ?: rec["actionCode"]?.jsonPrimitive?.contentOrNull
                                ?: rec.toString()
                            Text("→ $msg", color = glass.textPrimary, fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        // Metric & Horizon selectors for Forecast & Anomaly
        item {
            GlassCard(modifier = Modifier.fillMaxWidth()) {
                Text("2. Dự báo & Phân tích bất thường", color = glass.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("TEMPERATURE" to "Nhiệt độ", "HUMIDITY" to "Độ ẩm", "AIR_QUALITY" to "Không khí").forEach { (code, lbl) ->
                        FilterChip(
                            selected = metric == code,
                            onClick = { metric = code },
                            label = { Text(lbl, fontSize = 11.sp) },
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(60 to "60 phút", 180 to "3 giờ", 360 to "6 giờ").forEach { (mins, lbl) ->
                        FilterChip(
                            selected = horizonMinutes == mins,
                            onClick = { horizonMinutes = mins },
                            label = { Text(lbl, fontSize = 11.sp) },
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        enabled = !busy && !selectedHouseId.isNullOrBlank(),
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = glass.primaryOnAccent),
                        onClick = {
                            scope.launch {
                                busy = true
                                error = null
                                try {
                                    forecast = repository.forecastEnvironment(selectedHouseId!!, metric, horizonMinutes)
                                } catch (ex: Exception) {
                                    error = ex.message
                                } finally {
                                    busy = false
                                }
                            }
                        },
                    ) { Text("Chạy Dự báo", fontSize = 12.sp) }

                    OutlinedButton(
                        enabled = !busy && !selectedHouseId.isNullOrBlank(),
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(999.dp),
                        onClick = {
                            scope.launch {
                                busy = true
                                error = null
                                try {
                                    anomaly = repository.analyzeAnomaly(selectedHouseId!!, metric)
                                } catch (ex: Exception) {
                                    error = ex.message
                                } finally {
                                    busy = false
                                }
                            }
                        },
                    ) { Text("Quét Bất thường", fontSize = 12.sp) }
                }
            }
        }

        // Forecast result
        forecast?.let { fc ->
            item {
                val points = fc.forecasts.mapNotNull { it["predictedValue"]?.jsonPrimitive?.doubleOrNull }
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Dự báo ${Labels.metric(fc.metric)} (+${fc.horizonMinutes}p)", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                            Text(fc.modelName ?: "timeseries_regression", color = glass.textMuted, fontSize = 11.sp)
                        }
                        TabularValueText(
                            text = String.format(Locale.US, "%.1f %s", fc.value, Labels.metricUnit(fc.metric)),
                            fontSize = 22.sp,
                            color = glass.primaryText,
                        )
                    }
                    if (points.size >= 2) {
                        val fcColor = when (fc.metric.uppercase()) {
                            "HUMIDITY" -> glass.cold
                            "NH3", "AIR_QUALITY" -> glass.normal
                            else -> glass.critical
                        }
                        EnvironmentLineChart(
                            values = points,
                            lineColor = fcColor,
                            unit = Labels.metricUnit(fc.metric),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(120.dp),
                        )
                    }
                }
            }
        }

        // Anomaly result
        anomaly?.let { an ->
            item {
                val scoreTone = when {
                    an.anomalyScore >= 0.7 -> BadgeTone.CRITICAL
                    an.anomalyScore >= 0.4 -> BadgeTone.WARNING
                    else -> BadgeTone.NORMAL
                }
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Phân tích bất thường · ${Labels.metric(an.metric)}", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                            Text(an.baselineMethod ?: "rolling_zscore_iqr", color = glass.textMuted, fontSize = 11.sp)
                        }
                        StatusBadge(text = String.format(Locale.US, "Điểm %.2f", an.anomalyScore), tone = scoreTone)
                    }
                    if (an.flags.isEmpty()) {
                        Text("Không phát hiện chuỗi bất thường trong cửa sổ đánh giá.", color = glass.normal, fontSize = 12.sp)
                    } else {
                        an.flags.forEach { flag ->
                            val msg = flag["message"]?.jsonPrimitive?.contentOrNull ?: flag.toString()
                            GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                                Text("⚠ $msg", color = glass.warning, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}
