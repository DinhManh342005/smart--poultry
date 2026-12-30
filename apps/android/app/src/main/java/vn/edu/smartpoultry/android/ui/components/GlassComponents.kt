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
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.ui.theme.GlassPalette
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import java.util.Locale

enum class BadgeTone {
    NORMAL,
    ATTENTION,
    WARNING,
    CRITICAL,
    COLD,
    NEUTRAL,
}

/**
 * Layer 0: Atmospheric Backdrop matching Web/Desktop --ambient-mesh
 * (Warm Brooder Amber top-left · Cobalt Sky top-right · subtle Emerald bottom).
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
    val orbAmberAlpha = if (glass.isDark) 0.16f else 0.14f
    val orbSkyAlpha = if (glass.isDark) 0.14f else 0.11f
    val orbEmeraldAlpha = if (glass.isDark) 0.09f else 0.08f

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
                        colors = listOf(GlassPalette.OrbAmber.copy(alpha = orbAmberAlpha), Color.Transparent),
                        center = Offset(140f, 120f),
                        radius = 680f,
                    ),
                ),
        )
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(GlassPalette.OrbSky.copy(alpha = orbSkyAlpha), Color.Transparent),
                        center = Offset(940f, 240f),
                        radius = 660f,
                    ),
                ),
        )
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(GlassPalette.OrbEmerald.copy(alpha = orbEmeraldAlpha), Color.Transparent),
                        center = Offset(580f, 1650f),
                        radius = 740f,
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
    cornerRadius: Dp = 20.dp,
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
 * Highlighted Warm Brooder Amber Spotlight card matching Web/Desktop .glass-spotlight.
 */
@Composable
fun GlassSpotlightCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    val glass = LocalGlassColors.current
    val shape = RoundedCornerShape(22.dp)
    val bgBrush = Brush.linearGradient(
        colors = if (glass.isDark) {
            listOf(GlassPalette.OrbAmber.copy(alpha = 0.14f), glass.glassBg)
        } else {
            listOf(Color(0xD9FFFBEB), glass.glassBg)
        },
        start = Offset(0f, 0f),
        end = Offset(700f, 500f),
    )
    val borderBrush = Brush.linearGradient(
        colors = listOf(glass.primaryAccent.copy(alpha = 0.42f), glass.borderBottom),
    )
    Column(
        modifier = modifier
            .clip(shape)
            .background(bgBrush)
            .border(1.dp, borderBrush, shape)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        content = content,
    )
}

/**
 * Elevated frosted notice/disclaimer banner matching Web/Desktop Phương án 1:
 * frosted surface + 3dp left accent strip + vertically centered icon medallion + crisp textPrimary.
 */
@Composable
fun GlassNoticeBanner(
    title: String,
    body: String,
    icon: ImageVector,
    accentColor: Color,
    badgeText: String? = null,
    badgeTone: BadgeTone = BadgeTone.COLD,
    modifier: Modifier = Modifier,
) {
    val glass = LocalGlassColors.current
    val shape = RoundedCornerShape(16.dp)
    Surface(
        modifier = modifier,
        shape = shape,
        color = glass.glassBg,
        border = BorderStroke(1.dp, glass.borderBottom),
        shadowElevation = if (glass.isDark) 4.dp else 2.dp,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Min),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .width(3.dp)
                    .fillMaxHeight()
                    .background(accentColor),
            )
            Row(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 12.dp, vertical = 11.dp),
                horizontalArrangement = Arrangement.spacedBy(11.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(accentColor.copy(alpha = if (glass.isDark) 0.16f else 0.12f))
                        .border(1.dp, accentColor.copy(alpha = 0.35f), RoundedCornerShape(10.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = accentColor,
                        modifier = Modifier.size(18.dp),
                    )
                }
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = title,
                            color = glass.textPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f, fill = false),
                        )
                        if (!badgeText.isNullOrBlank()) {
                            StatusBadge(text = badgeText, tone = badgeTone)
                        }
                    }
                    Text(
                        text = body,
                        color = glass.textMuted,
                        fontSize = 12.sp,
                        lineHeight = 16.sp,
                    )
                }
            }
        }
    }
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
    val shape = RoundedCornerShape(14.dp)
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
        BadgeTone.WARNING -> glass.warning
        BadgeTone.CRITICAL -> glass.critical
        BadgeTone.COLD -> glass.cold
        BadgeTone.NEUTRAL -> glass.textMuted
    }
    val bgAlpha = when (tone) {
        BadgeTone.CRITICAL -> if (glass.isDark) 0.22f else 0.16f
        BadgeTone.WARNING -> if (glass.isDark) 0.16f else 0.12f
        else -> if (glass.isDark) 0.16f else 0.12f
    }
    val borderAlpha = if (tone == BadgeTone.CRITICAL) 0.48f else 0.34f
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .background(fg.copy(alpha = bgAlpha))
            .border(1.dp, fg.copy(alpha = borderAlpha), RoundedCornerShape(999.dp))
            .padding(horizontal = 10.dp, vertical = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            color = fg,
            fontSize = 11.sp,
            fontWeight = if (tone == BadgeTone.CRITICAL) FontWeight.Bold else FontWeight.SemiBold,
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
        style = TextStyle(fontFeatureSettings = "tnum"),
    )
}

/**
 * 1-touch pill selector for switching houses (frosted Warm Brooder Amber active pill matching Web SlidingTabs).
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
            val bg = if (selected) {
                glass.primaryAccent.copy(alpha = if (glass.isDark) 0.18f else 0.14f)
            } else {
                glass.glassChrome
            }
            val fg = if (selected) glass.primaryText else glass.textPrimary
            val borderColor = if (selected) glass.primaryAccent.copy(alpha = 0.55f) else glass.borderBottom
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
                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                )
            }
        }
    }
}

enum class KpiGradientStyle {
    PRIMARY,
    COLD,
    CRITICAL,
    NORMAL,
}

/**
 * Unified Frosted Glass KPI Card matching Web/Desktop DashboardPage:
 * frosted surface + edge-to-edge 2.5dp top accent bar + tinted glass icon medallion.
 */
@Composable
fun GradientKpiCard(
    label: String,
    value: String,
    subtitle: String,
    icon: ImageVector,
    style: KpiGradientStyle,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val glass = LocalGlassColors.current
    val accent = when (style) {
        KpiGradientStyle.PRIMARY -> glass.primaryAccent
        KpiGradientStyle.COLD -> glass.cold
        KpiGradientStyle.CRITICAL -> glass.critical
        KpiGradientStyle.NORMAL -> glass.normal
    }
    val valueColor = if (style == KpiGradientStyle.CRITICAL) glass.critical else glass.textPrimary
    val shape = RoundedCornerShape(18.dp)
    val specularBorder = BorderStroke(
        width = 1.dp,
        brush = Brush.linearGradient(
            colors = listOf(glass.borderTop, glass.borderBottom),
            start = Offset(0f, 0f),
            end = Offset(300f, 300f),
        ),
    )

    Surface(
        onClick = onClick,
        modifier = modifier,
        shape = shape,
        color = glass.glassBg,
        border = specularBorder,
        shadowElevation = if (glass.isDark) 5.dp else 2.dp,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.radialGradient(
                        colors = listOf(accent.copy(alpha = if (glass.isDark) 0.16f else 0.11f), Color.Transparent),
                        center = Offset(320f, 0f),
                        radius = 360f,
                    ),
                ),
        ) {
            // Edge-to-edge top accent bar
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.5.dp)
                    .align(Alignment.TopCenter)
                    .background(accent),
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 13.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = label,
                        color = glass.textMuted,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        modifier = Modifier.weight(1f),
                    )
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(accent.copy(alpha = if (glass.isDark) 0.16f else 0.12f))
                            .border(1.dp, accent.copy(alpha = 0.30f), RoundedCornerShape(10.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = accent,
                            modifier = Modifier.size(17.dp),
                        )
                    }
                }
                TabularValueText(
                    text = value,
                    fontSize = 26.sp,
                    color = valueColor,
                )
                Text(
                    text = subtitle,
                    color = glass.textMuted,
                    fontSize = 11.sp,
                    maxLines = 1,
                )
            }
        }
    }
}

/**
 * Circular AI Risk Score Gauge (3-tier: Emerald <40 · Warm Amber 40-69 · Crimson Red >=70).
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
            val arcStyle = Stroke(
                width = strokeWidth,
                cap = StrokeCap.Round,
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
                text = "Thấp nhất: ${String.format(Locale.US, "%.1f%s", minVal, unit)}",
                color = glass.textMuted,
                fontSize = 11.sp,
            )
            Text(
                text = "Cao nhất: ${String.format(Locale.US, "%.1f%s", maxVal, unit)}",
                color = glass.textMuted,
                fontSize = 11.sp,
            )
        }
        androidx.compose.foundation.Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 4.dp)
                .weight(1f, fill = true),
        ) {
            val w = size.width
            val h = size.height.coerceAtLeast(1f)
            val padY = 8.dp.toPx()
            val usableH = (h - padY * 2).coerceAtLeast(1f)
            val stepX = w / (values.size - 1).coerceAtLeast(1)

            val points = values.mapIndexed { idx, v ->
                val norm = ((v - minVal) / span).toFloat().coerceIn(0f, 1f)
                Offset(idx * stepX, padY + usableH * (1f - norm))
            }

            val linePath = Path().apply {
                moveTo(points.first().x, points.first().y)
                for (i in 1 until points.size) {
                    val prev = points[i - 1]
                    val curr = points[i]
                    val cx = (prev.x + curr.x) / 2f
                    cubicTo(cx, prev.y, cx, curr.y, curr.x, curr.y)
                }
            }
            val fillPath = Path().apply {
                addPath(linePath)
                lineTo(points.last().x, h)
                lineTo(points.first().x, h)
                close()
            }

            drawPath(
                path = fillPath,
                brush = Brush.verticalGradient(
                    colors = listOf(lineColor.copy(alpha = 0.26f), Color.Transparent),
                ),
            )
            drawPath(
                path = linePath,
                color = lineColor,
                style = Stroke(
                    width = 2.5.dp.toPx(),
                    cap = StrokeCap.Round,
                ),
            )
            drawCircle(
                color = lineColor.copy(alpha = 0.28f),
                radius = 7.dp.toPx(),
                center = points.last(),
            )
            drawCircle(
                color = lineColor,
                radius = 3.8.dp.toPx(),
                center = points.last(),
            )
        }
    }
}

/**
 * Horizontal Threshold Bar with 5 non-overlapping segments:
 * Deep Red Critical outer · Soft Rose-Red Warning inner · Emerald Green Normal center.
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
            .height(14.dp),
    ) {
        val barH = 6.dp.toPx()
        val cy = size.height / 2f
        val top = cy - barH / 2f
        val corner = CornerRadius(barH / 2f, barH / 2f)

        drawRoundRect(
            color = glass.borderBottom,
            topLeft = Offset(0f, top),
            size = Size(size.width, barH),
            cornerRadius = corner,
        )
        if (aStart > 0f) {
            drawRoundRect(
                color = glass.critical.copy(alpha = 0.68f),
                topLeft = Offset(0f, top),
                size = Size(size.width * aStart, barH),
                cornerRadius = corner,
            )
        }
        if (nStart > aStart) {
            drawRect(
                color = glass.warning.copy(alpha = 0.42f),
                topLeft = Offset(size.width * aStart, top),
                size = Size(size.width * (nStart - aStart), barH),
            )
        }
        if (nEnd > nStart) {
            drawRect(
                color = glass.normal.copy(alpha = 0.68f),
                topLeft = Offset(size.width * nStart, top),
                size = Size(size.width * (nEnd - nStart), barH),
            )
        }
        if (aEnd > nEnd) {
            drawRect(
                color = glass.warning.copy(alpha = 0.42f),
                topLeft = Offset(size.width * nEnd, top),
                size = Size(size.width * (aEnd - nEnd), barH),
            )
        }
        if (aEnd < 1f) {
            drawRoundRect(
                color = glass.critical.copy(alpha = 0.68f),
                topLeft = Offset(size.width * aEnd, top),
                size = Size(size.width * (1f - aEnd), barH),
                cornerRadius = corner,
            )
        }
        drawCircle(
            color = glass.textPrimary,
            radius = 5.dp.toPx(),
            center = Offset(size.width * marker, cy),
        )
    }
}
