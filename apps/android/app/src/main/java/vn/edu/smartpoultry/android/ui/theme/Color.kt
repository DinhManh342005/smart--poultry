package vn.edu.smartpoultry.android.ui.theme

import androidx.compose.ui.graphics.Color

/**
 * Spatial Glassmorphism color tokens synced 1-to-1 with:
 *   - apps/web/src/index.css (Warm Brooder Amber + Soft Warm Daylight / Deep Nocturne Glass)
 *   - WCAG AA >= 4.5:1 contrast on Light and Dark glass surfaces
 */
object GlassPalette {
    // Light Daylight Glass (Warm cream-slate — no emerald tint)
    val LightCanvas = Color(0xFFF8F6F2)
    val LightCanvasMid = Color(0xFFF1EFE9)
    val LightCanvasCool = Color(0xFFEFF2F7)
    val LightPrimary = Color(0xFFB45309)          // Warm Brooder Amber 700 (5.0:1 vs white)
    val LightPrimaryOnAccent = Color(0xFFFFFFFF)
    val LightPrimaryText = Color(0xFF9A3412)      // Amber 800 (>= 6.4:1 on light glass)
    val LightWarmHighlight = Color(0xFFD97706)
    val LightNormal = Color(0xFF066A4C)           // Emerald 800 (WCAG AA)
    val LightAttention = Color(0xFF9A4A0A)        // Operational amber (Brooding / Pending)
    val LightWarning = Color(0xFFBE123C)          // Rose-Red 700 (Level-1 Alert / Attention breach)
    val LightCritical = Color(0xFFB91C1C)         // Crimson Red 700 (Level-2 Critical / High risk)
    val LightCold = Color(0xFF0369A1)             // Sky 700 (5.9:1 on light glass)
    val LightTextPrimary = Color(0xFF0F172A)
    val LightTextMuted = Color(0xFF475569)
    val LightGlassBg = Color(0xBDFFFFFF)          // ~74% frosted daylight glass
    val LightGlassChrome = Color(0xCCFFFFFF)      // ~80% floating top/bottom chrome
    val LightGlassSubtile = Color(0xA6FFFFFF)     // ~65% nested subtile
    val LightBorderTop = Color(0xF5FFFFFF)
    val LightBorderBottom = Color(0x240F172A)

    // Dark Nocturne Glass (Deep cobalt-navy glass)
    val DarkCanvas = Color(0xFF070D16)
    val DarkCanvasMid = Color(0xFF0D1626)
    val DarkCanvasDeep = Color(0xFF0A1220)
    val DarkPrimary = Color(0xFFF59E0B)           // Warm Brooder Amber 500
    val DarkPrimaryOnAccent = Color(0xFF140C02)   // Deep espresso ink (10.1:1 vs #F59E0B)
    val DarkPrimaryText = Color(0xFFFBBF24)       // Amber 400
    val DarkWarmHighlight = Color(0xFFFBBF24)
    val DarkNormal = Color(0xFF34D399)            // Emerald 400
    val DarkAttention = Color(0xFFFBBF24)         // Operational amber
    val DarkWarning = Color(0xFFFB7185)           // Coral Rose-Red 400 (6.8:1 on dark glass)
    val DarkCritical = Color(0xFFF87171)          // Red 400
    val DarkCold = Color(0xFF38BDF8)              // Bright Sky 400 (8.4:1 on dark glass)
    val DarkTextPrimary = Color(0xFFF1F5F9)
    val DarkTextMuted = Color(0xFF94A3B8)
    val DarkGlassBg = Color(0xA6131C31)           // ~65% deep frosted card
    val DarkGlassChrome = Color(0xBD0B1220)       // ~74% floating top/bottom chrome
    val DarkGlassSubtile = Color(0x14FFFFFF)
    val DarkBorderTop = Color(0x38FFFFFF)
    val DarkBorderBottom = Color(0x1AFFFFFF)

    // Ambient volumetric orbs (matching Web/Desktop --ambient-mesh)
    val OrbAmber = Color(0xFFF59E0B)
    val OrbSky = Color(0xFF3B82F6)
    val OrbEmerald = Color(0xFF10B981)
}
