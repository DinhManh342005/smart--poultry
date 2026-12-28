package vn.edu.smartpoultry.android.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.ui.theme.GlassPalette
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors

enum class BadgeTone {
    NORMAL,
    ATTENTION,
    CRITICAL,
    COLD,
    NEUTRAL,
}

/**
 * Layer 0: Atmospheric Backdrop with soft radial emerald, sky and warm brooder amber orbs.
 */
@Composable
fun AmbientGlassBackdrop(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit,
) {
    val glass = LocalGlassColors.current
    val baseGradient = Brush.linearGradient(
        colors = listOf(glass.canvas, glass.canvasMid, glass.canvasEnd),
        start = Offset(0f, 0f),
        end = Offset(1000f, 1800f),
    )
    val orbAlphaPrimary = if (glass.isDark) 0.22f else 0.18f
    val orbAlphaWarm = if (glass.isDark) 0.16f else 0.14f

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(baseGradient),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(GlassPalette.OrbEmerald.copy(alpha = orbAlphaPrimary), Color.Transparent),
                        center = Offset(180f, 160f),
                        radius = 700f,
                    ),
                ),
        )
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(GlassPalette.OrbAmber.copy(alpha = orbAlphaWarm), Color.Transparent),
                        center = Offset(900f, 1450f),
                        radius = 780f,
                    ),
                ),
        )
        content()
    }
}

/**
 * Layer 2: Elevated Spatial Bento GlassCard with directional top-left specular border.
 */
@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 22.dp,
    padding: Dp = 16.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    val glass = LocalGlassColors.current
    val shape = RoundedCornerShape(cornerRadius)
    val specularBorder = BorderStroke(
        width = 1.dp,
        brush = Brush.linearGradient(
            colors = listOf(glass.borderTop, glass.borderBottom),
            start = Offset(0f, 0f),
            end = Offset(400f, 400f),
        ),
    )
    Surface(
        modifier = modifier,
        shape = shape,
        color = glass.glassBg,
        border = specularBorder,
        shadowElevation = if (glass.isDark) 6.dp else 3.dp,
    ) {
        Column(
            modifier = Modifier.padding(padding),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            content = content,
        )
    }
}

/**
 * Highlighted Spatial Spotlight card for hero KPIs and active control status.
 */
@Composable
fun GlassSpotlightCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    val glass = LocalGlassColors.current
    val shape = RoundedCornerShape(24.dp)
    val bgBrush = Brush.linearGradient(
        colors = if (glass.isDark) {
            listOf(GlassPalette.OrbEmerald.copy(alpha = 0.22f), glass.glassBg)
        } else {
            listOf(Color(0xCCECFDF5), glass.glassBg)
        },
        start = Offset(0f, 0f),
        end = Offset(700f, 500f),
    )
    val borderBrush = Brush.linearGradient(
        colors = listOf(glass.primaryAccent.copy(alpha = 0.45f), glass.borderBottom),
    )
    Column(
        modifier = modifier
            .clip(shape)
            .background(bgBrush)
            .border(1.dp, borderBrush, shape)
            .padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        content = content,
    )
}

/**
 * Nested subtile card for Zone sensor metrics inside a GlassCard.
 */
@Composable
fun GlassSubtile(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    val glass = LocalGlassColors.current
    val shape = RoundedCornerShape(16.dp)
    Column(
        modifier = modifier
            .clip(shape)
            .background(glass.glassSubtile)
            .border(1.dp, glass.borderBottom, shape)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
        content = content,
    )
}

@Composable
fun StatusBadge(
    text: String,
    tone: BadgeTone,
    modifier: Modifier = Modifier,
) {
    val glass = LocalGlassColors.current
    val fg = when (tone) {
        BadgeTone.NORMAL -> glass.normal
        BadgeTone.ATTENTION -> glass.attention
        BadgeTone.CRITICAL -> glass.critical
        BadgeTone.COLD -> glass.cold
        BadgeTone.NEUTRAL -> glass.textMuted
    }
    val bg = fg.copy(alpha = if (glass.isDark) 0.18f else 0.13f)
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .background(bg)
            .border(1.dp, fg.copy(alpha = 0.35f), RoundedCornerShape(999.dp))
            .padding(horizontal = 10.dp, vertical = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            color = fg,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

/**
 * Monospace tabular numeric readout so realtime sensor values never jitter horizontally.
 */
@Composable
fun TabularValueText(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = LocalGlassColors.current.textPrimary,
    fontSize: TextUnit = 22.sp,
    fontWeight: FontWeight.Companion.() -> FontWeight = { Bold },
) {
    Text(
        text = text,
        modifier = modifier,
        color = color,
        fontSize = fontSize,
        fontWeight = FontWeight.fontWeight(),
        fontFamily = FontFamily.Monospace,
        style = androidx.compose.ui.text.TextStyle(fontFeatureSettings = "tnum"),
    )
}

/**
 * 1-touch pill selector for switching houses (matches SKILL.md §2 UX rule).
 */
@Composable
fun HousePillSelector(
    houses: List<HouseDto>,
    selectedHouseId: String?,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val glass = LocalGlassColors.current
    if (houses.isEmpty()) return
    Row(
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        houses.forEach { house ->
            val selected = house.id == selectedHouseId
            val bg = if (selected) glass.primaryAccent else glass.glassChrome
            val fg = if (selected) Color.White else glass.textPrimary
            val borderColor = if (selected) glass.primaryAccent else glass.borderTop
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(bg)
                    .border(1.dp, borderColor, RoundedCornerShape(999.dp))
                    .clickable { onSelect(house.id) }
                    .padding(horizontal = 14.dp, vertical = 8.dp),
            ) {
                Text(
                    text = "${house.code} · ${house.name}",
                    color = fg,
                    fontSize = 13.sp,
                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                )
            }
        }
    }
}

enum class KpiGradientStyle(val start: Color, val end: Color) {
    PRIMARY(Color(0xFF059669), Color(0xFF10B981)),
    BLUE(Color(0xFF2563EB), Color(0xFF38BDF8)),
    ORANGE(Color(0xFFEA580C), Color(0xFFF59E0B)),
    PURPLE(Color(0xFF7C3AED), Color(0xFFA855F7)),
}

/**
 * Vibrant Gradient KPI Card matching Web DashboardPage (SKILL.md §0).
 */
@Composable
fun GradientKpiCard(
    label: String,
    value: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    style: KpiGradientStyle,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(18.dp)
    Box(
        modifier = modifier
            .clip(shape)
            .background(Brush.linearGradient(listOf(style.start, style.end)))
            .border(1.dp, Color.White.copy(alpha = 0.28f), shape)
            .clickable(onClick = onClick)
            .padding(14.dp),
    ) {
        androidx.compose.material3.Icon(
            imageVector = icon,
            contentDescription = null,
            tint = Color.White.copy(alpha = 0.18f),
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 0.dp)
                .then(Modifier),
        )
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                androidx.compose.material3.Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = Color.White.copy(alpha = 0.9f),
                    modifier = Modifier.padding(0.dp),
                )
                Text(
                    text = label,
                    color = Color.White.copy(alpha = 0.9f),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                )
            }
            TabularValueText(
                text = value,
                fontSize = 26.sp,
                color = Color.White,
            )
            Text(
                text = subtitle,
                color = Color.White.copy(alpha = 0.82f),
                fontSize = 11.sp,
                maxLines = 1,
            )
        }
    }
}

/**
 * Circular AI Risk Score Gauge matching Web DashboardPage RiskGaugeCard.
 */
@Composable
fun RiskGaugeArc(
    score: Int,
    label: String,
    modifier: Modifier = Modifier,
) {
    val glass = LocalGlassColors.current
    val clamped = score.coerceIn(0, 100)
    val arcColor = when {
        clamped >= 70 -> glass.critical
        clamped >= 40 -> glass.attention
        else -> glass.normal
    }
    Box(
        modifier = modifier,
        contentAlignment = Alignment.Center,
    ) {
        androidx.compose.foundation.Canvas(
            modifier = Modifier
                .padding(8.dp)
                .fillMaxSize(),
        ) {
            val strokeWidth = 14.dp.toPx()
            val arcStyle = androidx.compose.ui.graphics.drawscope.Stroke(
                width = strokeWidth,
                cap = androidx.compose.ui.graphics.StrokeCap.Round,
            )
            drawArc(
                color = glass.borderBottom,
                startAngle = 140f,
                sweepAngle = 260f,
                useCenter = false,
                style = arcStyle,
            )
            drawArc(
                color = arcColor,
                startAngle = 140f,
                sweepAngle = 260f * (clamped / 100f),
                useCenter = false,
                style = arcStyle,
            )
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            TabularValueText(text = "$clamped", fontSize = 28.sp, color = arcColor)
            Text(text = label, color = glass.textMuted, fontSize = 11.sp, fontWeight = FontWeight.Medium)
        }
    }
}

/**
 * Smooth Environment Trend Line Chart matching Web DashboardPage TempChartCard.
 */
@Composable
fun EnvironmentLineChart(
    values: List<Double>,
    lineColor: Color,
    unit: String,
    modifier: Modifier = Modifier,
) {
    val glass = LocalGlassColors.current
    if (values.size < 2) {
        Text("Chưa đủ điểm đo để vẽ biểu đồ xu hướng.", color = glass.textMuted, fontSize = 12.sp)
        return
    }
    val minVal = values.min()
    val maxVal = values.max()
    val span = (maxVal - minVal).takeIf { it > 0.001 } ?: 1.0

    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = "Thấp nhất: ${String.format(java.util.Locale.US, "%.1f%s", minVal, unit)}",
                color = glass.textMuted,
                fontSize = 11.sp,
            )
            Text(
                text = "Cao nhất: ${String.format(java.util.Locale.US, "%.1f%s", maxVal, unit)}",
                color = glass.textMuted,
                fontSize = 11.sp,
            )
        }
        androidx.compose.foundation.Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 4.dp)
                .then(Modifier),
        ) {
            val w = size.width
            val h = size.height.coerceAtLeast(110.dp.toPx())
            val padY = 10.dp.toPx()
            val usableH = (h - padY * 2).coerceAtLeast(1f)
            val stepX = w / (values.size - 1).coerceAtLeast(1)

            val points = values.mapIndexed { idx, v ->
                val norm = ((v - minVal) / span).toFloat().coerceIn(0f, 1f)
                Offset(idx * stepX, padY + usableH * (1f - norm))
            }

            val linePath = androidx.compose.ui.graphics.Path().apply {
                moveTo(points.first().x, points.first().y)
                for (i in 1 until points.size) {
                    val prev = points[i - 1]
                    val curr = points[i]
                    val cx = (prev.x + curr.x) / 2f
                    cubicTo(cx, prev.y, cx, curr.y, curr.x, curr.y)
                }
            }
            val fillPath = androidx.compose.ui.graphics.Path().apply {
                addPath(linePath)
                lineTo(points.last().x, h)
                lineTo(points.first().x, h)
                close()
            }

            drawPath(
                path = fillPath,
                brush = Brush.verticalGradient(
                    colors = listOf(lineColor.copy(alpha = 0.28f), Color.Transparent),
                ),
            )
            drawPath(
                path = linePath,
                color = lineColor,
                style = androidx.compose.ui.graphics.drawscope.Stroke(
                    width = 2.5.dp.toPx(),
                    cap = androidx.compose.ui.graphics.StrokeCap.Round,
                ),
            )
            drawCircle(
                color = lineColor,
                radius = 4.dp.toPx(),
                center = points.last(),
            )
        }
    }
}

/**
 * Horizontal Threshold Bar matching Web IotMonitoringPage ThresholdBar.
 */
@Composable
fun ThresholdBar(
    value: Double,
    minNormal: Double?,
    maxNormal: Double?,
    minAttention: Double?,
    maxAttention: Double?,
    minCritical: Double?,
    maxCritical: Double?,
    modifier: Modifier = Modifier,
) {
    val glass = LocalGlassColors.current
    val lo = minCritical ?: minAttention ?: minNormal ?: return
    val hi = maxCritical ?: maxAttention ?: maxNormal ?: return
    if (hi <= lo) return
    val span = hi - lo
    fun frac(v: Double?, fallback: Float): Float =
        v?.let { ((it - lo) / span).toFloat().coerceIn(0f, 1f) } ?: fallback

    val aStart = frac(minAttention, 0f)
    val aEnd = frac(maxAttention, 1f)
    val nStart = frac(minNormal, aStart)
    val nEnd = frac(maxNormal, aEnd)
    val marker = frac(value, 0.5f)

    androidx.compose.foundation.Canvas(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
    ) {
        val barH = 6.dp.toPx()
        val cy = size.height / 2f
        val top = cy - barH / 2f
        val corner = androidx.compose.ui.geometry.CornerRadius(barH / 2f, barH / 2f)

        drawRoundRect(
            color = glass.critical.copy(alpha = 0.25f),
            topLeft = Offset(0f, top),
            size = androidx.compose.ui.geometry.Size(size.width, barH),
            cornerRadius = corner,
        )
        drawRect(
            color = glass.attention.copy(alpha = 0.45f),
            topLeft = Offset(size.width * aStart, top),
            size = androidx.compose.ui.geometry.Size((size.width * (aEnd - aStart)).coerceAtLeast(0f), barH),
        )
        drawRect(
            color = glass.normal.copy(alpha = 0.65f),
            topLeft = Offset(size.width * nStart, top),
            size = androidx.compose.ui.geometry.Size((size.width * (nEnd - nStart)).coerceAtLeast(0f), barH),
        )
        drawCircle(
            color = glass.textPrimary,
            radius = 5.dp.toPx(),
            center = Offset(size.width * marker, cy),
        )
    }
}
