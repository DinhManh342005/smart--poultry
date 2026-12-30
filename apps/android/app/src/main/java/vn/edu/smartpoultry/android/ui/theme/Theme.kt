package vn.edu.smartpoultry.android.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

@Immutable
data class GlassColors(
    val isDark: Boolean,
    val canvas: Color,
    val canvasMid: Color,
    val canvasEnd: Color,
    val glassBg: Color,
    val glassChrome: Color,
    val glassSubtile: Color,
    val borderTop: Color,
    val borderBottom: Color,
    val primaryAccent: Color,
    val primaryOnAccent: Color,
    val primaryText: Color,
    val warmHighlight: Color,
    val normal: Color,
    val attention: Color,
    val warning: Color,
    val critical: Color,
    val cold: Color,
    val textPrimary: Color,
    val textMuted: Color,
)

val LightGlassColors = GlassColors(
    isDark = false,
    canvas = GlassPalette.LightCanvas,
    canvasMid = GlassPalette.LightCanvasMid,
    canvasEnd = GlassPalette.LightCanvasCool,
    glassBg = GlassPalette.LightGlassBg,
    glassChrome = GlassPalette.LightGlassChrome,
    glassSubtile = GlassPalette.LightGlassSubtile,
    borderTop = GlassPalette.LightBorderTop,
    borderBottom = GlassPalette.LightBorderBottom,
    primaryAccent = GlassPalette.LightPrimary,
    primaryOnAccent = GlassPalette.LightPrimaryOnAccent,
    primaryText = GlassPalette.LightPrimaryText,
    warmHighlight = GlassPalette.LightWarmHighlight,
    normal = GlassPalette.LightNormal,
    attention = GlassPalette.LightAttention,
    warning = GlassPalette.LightWarning,
    critical = GlassPalette.LightCritical,
    cold = GlassPalette.LightCold,
    textPrimary = GlassPalette.LightTextPrimary,
    textMuted = GlassPalette.LightTextMuted,
)

val DarkGlassColors = GlassColors(
    isDark = true,
    canvas = GlassPalette.DarkCanvas,
    canvasMid = GlassPalette.DarkCanvasMid,
    canvasEnd = GlassPalette.DarkCanvasDeep,
    glassBg = GlassPalette.DarkGlassBg,
    glassChrome = GlassPalette.DarkGlassChrome,
    glassSubtile = GlassPalette.DarkGlassSubtile,
    borderTop = GlassPalette.DarkBorderTop,
    borderBottom = GlassPalette.DarkBorderBottom,
    primaryAccent = GlassPalette.DarkPrimary,
    primaryOnAccent = GlassPalette.DarkPrimaryOnAccent,
    primaryText = GlassPalette.DarkPrimaryText,
    warmHighlight = GlassPalette.DarkWarmHighlight,
    normal = GlassPalette.DarkNormal,
    attention = GlassPalette.DarkAttention,
    warning = GlassPalette.DarkWarning,
    critical = GlassPalette.DarkCritical,
    cold = GlassPalette.DarkCold,
    textPrimary = GlassPalette.DarkTextPrimary,
    textMuted = GlassPalette.DarkTextMuted,
)

val LocalGlassColors = staticCompositionLocalOf { DarkGlassColors }

private val LightM3Colors = lightColorScheme(
    primary = GlassPalette.LightPrimary,
    onPrimary = GlassPalette.LightPrimaryOnAccent,
    primaryContainer = Color(0xFFFFEDD5),
    onPrimaryContainer = GlassPalette.LightPrimaryText,
    secondary = GlassPalette.LightCold,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFE0F2FE),
    onSecondaryContainer = GlassPalette.LightCold,
    background = GlassPalette.LightCanvas,
    onBackground = GlassPalette.LightTextPrimary,
    surface = GlassPalette.LightGlassBg,
    onSurface = GlassPalette.LightTextPrimary,
    surfaceVariant = GlassPalette.LightGlassSubtile,
    onSurfaceVariant = GlassPalette.LightTextMuted,
    outline = Color(0x330F172A),
    error = GlassPalette.LightCritical,
    onError = Color.White,
)

private val DarkM3Colors = darkColorScheme(
    primary = GlassPalette.DarkPrimary,
    onPrimary = GlassPalette.DarkPrimaryOnAccent,
    primaryContainer = Color(0xFF452405),
    onPrimaryContainer = GlassPalette.DarkPrimaryText,
    secondary = GlassPalette.DarkCold,
    onSecondary = Color(0xFF041A29),
    secondaryContainer = Color(0xFF0C2A42),
    onSecondaryContainer = GlassPalette.DarkCold,
    background = GlassPalette.DarkCanvas,
    onBackground = GlassPalette.DarkTextPrimary,
    surface = GlassPalette.DarkGlassBg,
    onSurface = GlassPalette.DarkTextPrimary,
    surfaceVariant = GlassPalette.DarkGlassSubtile,
    onSurfaceVariant = GlassPalette.DarkTextMuted,
    outline = Color(0x2EFFFFFF),
    error = GlassPalette.DarkCritical,
    onError = Color(0xFF140707),
)

private val SmartPoultryTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 28.sp,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp,
    ),
)

@Composable
fun SmartPoultryTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit,
) {
    val view = androidx.compose.ui.platform.LocalView.current
    if (!view.isInEditMode) {
        androidx.compose.runtime.SideEffect {
            val window = (view.context as? android.app.Activity)?.window ?: return@SideEffect
            val controller = androidx.core.view.WindowCompat.getInsetsController(window, view)
            controller.isAppearanceLightStatusBars = !darkTheme
            controller.isAppearanceLightNavigationBars = !darkTheme
        }
    }
    val glass = if (darkTheme) DarkGlassColors else LightGlassColors
    val m3 = if (darkTheme) DarkM3Colors else LightM3Colors
    CompositionLocalProvider(LocalGlassColors provides glass) {
        MaterialTheme(
            colorScheme = m3,
            typography = SmartPoultryTypography,
            content = content,
        )
    }
}
