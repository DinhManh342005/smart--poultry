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
