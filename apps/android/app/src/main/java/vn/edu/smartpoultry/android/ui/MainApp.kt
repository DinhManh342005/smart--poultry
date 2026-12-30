package vn.edu.smartpoultry.android.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Agriculture
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.HomeWork
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.MedicalServices
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Sensors
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.local.SessionStore
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.AmbientGlassBackdrop
import vn.edu.smartpoultry.android.ui.screens.AiInsightsScreen
import vn.edu.smartpoultry.android.ui.screens.CameraVisionScreen
import vn.edu.smartpoultry.android.ui.screens.CareKnowledgeScreen
import vn.edu.smartpoultry.android.ui.screens.ControlScreen
import vn.edu.smartpoultry.android.ui.screens.DashboardScreen
import vn.edu.smartpoultry.android.ui.screens.FarmsHousesScreen
import vn.edu.smartpoultry.android.ui.screens.FlocksScreen
import vn.edu.smartpoultry.android.ui.screens.IotAlertsScreen
import vn.edu.smartpoultry.android.ui.screens.LoginScreen
import vn.edu.smartpoultry.android.ui.screens.ReportsScreen
import vn.edu.smartpoultry.android.ui.screens.SettingsAdminScreen
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import vn.edu.smartpoultry.android.ui.theme.SmartPoultryTheme

private enum class AppRoute(val label: String, val shortLabel: String, val icon: ImageVector, val section: String) {
    DASHBOARD("Tổng quan trang trại", "Tổng quan", Icons.Rounded.Dashboard, "Giám sát"),
    IOT("Giám sát IoT & Cảnh báo", "IoT", Icons.Rounded.Sensors, "Giám sát"),
    CONTROL("Điều khiển thiết bị", "Điều khiển", Icons.Rounded.Tune, "Giám sát"),
    CAMERA("Camera AI Vision", "Camera AI", Icons.Rounded.CameraAlt, "Trí tuệ nhân tạo"),
    AI_INSIGHTS("AI Insights & Dự báo", "AI Insights", Icons.Rounded.AutoAwesome, "Trí tuệ nhân tạo"),
    FARMS("Trang trại & Chuồng", "Chuồng", Icons.Rounded.HomeWork, "Quản lý trại"),
    FLOCKS("Quản lý Đàn nuôi", "Đàn nuôi", Icons.Rounded.Agriculture, "Quản lý trại"),
    CARE("Chăm sóc & Tri thức", "Chăm sóc", Icons.Rounded.MedicalServices, "Quản lý trại"),
    REPORTS("Báo cáo & Thống kê", "Báo cáo", Icons.Rounded.Assessment, "Hệ thống"),
    SETTINGS("Cài đặt & Quản trị", "Cài đặt", Icons.Rounded.Settings, "Hệ thống"),
}

@Composable
fun MainApp(sessionStore: SessionStore) {
    var darkTheme by remember { mutableStateOf(sessionStore.darkMode) }
    var loggedIn by remember { mutableStateOf(sessionStore.isLoggedIn()) }
    var sessionNotice by remember { mutableStateOf<String?>(null) }

    val repository = remember {
        PoultryRepository(
            sessionStore = sessionStore,
            onUnauthorized = {
                sessionNotice = "Phiên đăng nhập đã hết hạn (401). Vui lòng đăng nhập lại."
                loggedIn = false
            },
        )
    }

    SmartPoultryTheme(darkTheme = darkTheme) {
        if (!loggedIn) {
            LoginScreen(
                repository = repository,
                initialBaseUrl = sessionStore.baseUrl,
                darkTheme = darkTheme,
                sessionExpiredNotice = sessionNotice,
                onToggleTheme = {
                    darkTheme = !darkTheme
                    sessionStore.darkMode = darkTheme
                },
                onLoginSuccess = {
                    sessionNotice = null
                    loggedIn = true
                },
            )
        } else {
            AuthenticatedShell(
                repository = repository,
                sessionStore = sessionStore,
                darkTheme = darkTheme,
                onToggleTheme = {
                    darkTheme = !darkTheme
                    sessionStore.darkMode = darkTheme
                },
                onLogout = {
                    repository.logout()
                    sessionNotice = null
                    loggedIn = false
                },
            )
        }
    }
}

@Composable
private fun AuthenticatedShell(
    repository: PoultryRepository,
    sessionStore: SessionStore,
    darkTheme: Boolean,
    onToggleTheme: () -> Unit,
    onLogout: () -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)

    var currentRoute by remember { mutableStateOf(AppRoute.DASHBOARD) }
    var houses by remember { mutableStateOf<List<HouseDto>>(emptyList()) }
    var selectedHouseId by remember { mutableStateOf<String?>(null) }
    var housesVersion by remember { mutableIntStateOf(0) }

    LaunchedEffect(housesVersion) {
        runCatching { repository.listHouses() }.onSuccess { list ->
            houses = list
            if (selectedHouseId == null && list.isNotEmpty()) {
                selectedHouseId = list.first().id
            }
        }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(
                drawerContainerColor = glass.canvasMid,
                modifier = Modifier.width(280.dp),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .statusBarsPadding()
                        .navigationBarsPadding()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        text = "SMART POULTRY",
                        color = glass.primaryText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.4.sp,
                        modifier = Modifier.padding(horizontal = 8.dp),
                    )
                    val roleLabel = sessionStore.roles.firstOrNull()?.let { Labels.role(it) } ?: ""
                    Text(
                        text = "${sessionStore.username ?: ""} · $roleLabel",
                        color = glass.textMuted,
                        fontSize = 12.sp,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    HorizontalDivider(color = glass.borderBottom)
                    Spacer(modifier = Modifier.height(6.dp))

                    val sections = AppRoute.entries.groupBy { it.section }
                    sections.forEach { (sectionTitle, routes) ->
                        Text(
                            text = sectionTitle.uppercase(),
                            color = glass.textMuted,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            letterSpacing = 0.8.sp,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                        routes.forEach { route ->
                            val active = currentRoute == route
                            val itemShape = RoundedCornerShape(12.dp)
                            val itemModifier = Modifier
                                .fillMaxWidth()
                                .clip(itemShape)
                                .then(
                                    if (active) {
                                        Modifier
                                            .background(glass.primaryAccent.copy(alpha = if (glass.isDark) 0.16f else 0.12f))
                                            .border(1.dp, glass.primaryAccent.copy(alpha = 0.45f), itemShape)
                                    } else {
                                        Modifier
                                    },
                                )
                                .clickable {
                                    currentRoute = route
                                    scope.launch { drawerState.close() }
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp)

                            Row(
                                modifier = itemModifier,
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                if (active) {
                                    Box(
                                        modifier = Modifier
                                            .width(3.dp)
                                            .height(18.dp)
                                            .clip(RoundedCornerShape(999.dp))
                                            .background(glass.primaryAccent),
                                    )
                                }
                                Icon(
                                    imageVector = route.icon,
                                    contentDescription = route.label,
                                    tint = if (active) glass.primaryText else glass.textMuted,
                                )
                                Text(
                                    text = route.label,
                                    color = if (active) glass.primaryText else glass.textPrimary,
                                    fontSize = 13.sp,
                                    fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                )
                            }
                        }
                    }
                }
            }
        },
    ) {
        AmbientGlassBackdrop {
            Scaffold(
                containerColor = Color.Transparent,
                topBar = {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .statusBarsPadding()
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(glass.glassChrome)
                            .border(1.dp, glass.borderTop, RoundedCornerShape(999.dp))
                            .padding(horizontal = 8.dp, vertical = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(onClick = { scope.launch { drawerState.open() } }) {
                                Icon(Icons.Rounded.Menu, contentDescription = "Mở menu", tint = glass.textPrimary)
                            }
                            Column {
                                Text(
                                    text = currentRoute.shortLabel,
                                    color = glass.textPrimary,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 15.sp,
                                )
                                val roleLabel = sessionStore.roles.firstOrNull()?.let { Labels.role(it) } ?: ""
                                Text(
                                    text = "${sessionStore.username ?: ""} · $roleLabel",
                                    color = glass.textMuted,
                                    fontSize = 11.sp,
                                )
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(onClick = onToggleTheme) {
                                Icon(
                                    imageVector = if (darkTheme) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                    contentDescription = "Đổi Sáng/Tối",
                                    tint = if (darkTheme) glass.warmHighlight else glass.cold,
                                )
                            }
                            IconButton(onClick = onLogout) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.Logout,
                                    contentDescription = "Đăng xuất",
                                    tint = glass.textMuted,
                                )
                            }
                        }
                    }
                },
                bottomBar = {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(glass.glassChrome)
                            .border(1.dp, glass.borderTop, RoundedCornerShape(999.dp)),
                    ) {
                        val navColors = NavigationBarItemDefaults.colors(
                            selectedIconColor = glass.primaryText,
                            selectedTextColor = glass.primaryText,
                            indicatorColor = glass.primaryAccent.copy(alpha = if (glass.isDark) 0.18f else 0.14f),
                            unselectedIconColor = glass.textMuted,
                            unselectedTextColor = glass.textMuted,
                        )
                        NavigationBar(containerColor = Color.Transparent, tonalElevation = 0.dp) {
                            listOf(
                                AppRoute.DASHBOARD,
                                AppRoute.IOT,
                                AppRoute.CONTROL,
                                AppRoute.CAMERA,
                            ).forEach { route ->
                                NavigationBarItem(
                                    selected = currentRoute == route,
                                    onClick = { currentRoute = route },
                                    colors = navColors,
                                    icon = { Icon(route.icon, contentDescription = route.shortLabel) },
                                    label = { Text(route.shortLabel, fontSize = 11.sp, maxLines = 1) },
                                )
                            }
                            NavigationBarItem(
                                selected = currentRoute !in setOf(
                                    AppRoute.DASHBOARD,
                                    AppRoute.IOT,
                                    AppRoute.CONTROL,
                                    AppRoute.CAMERA,
                                ),
                                onClick = { scope.launch { drawerState.open() } },
                                colors = navColors,
                                icon = { Icon(Icons.Rounded.Menu, contentDescription = "Thêm") },
                                label = { Text("Thêm", fontSize = 11.sp) },
                            )
                        }
                    }
                },
            ) { innerPadding ->
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(innerPadding),
                ) {
                    when (currentRoute) {
                        AppRoute.DASHBOARD -> DashboardScreen(
                            repository = repository,
                            onOpenHouseIot = { houseId ->
                                selectedHouseId = houseId
                                currentRoute = AppRoute.IOT
                            },
                            onOpenHouseControl = { houseId ->
                                selectedHouseId = houseId
                                currentRoute = AppRoute.CONTROL
                            },
                            onOpenFarms = { currentRoute = AppRoute.FARMS },
                            onOpenFlocks = { currentRoute = AppRoute.FLOCKS },
                            onOpenAlerts = { currentRoute = AppRoute.IOT },
                            onOpenAiInsights = { currentRoute = AppRoute.AI_INSIGHTS },
                        )
                        AppRoute.IOT -> IotAlertsScreen(
                            repository = repository,
                            houses = houses,
                            selectedHouseId = selectedHouseId,
                            onSelectHouse = { selectedHouseId = it },
                        )
                        AppRoute.CONTROL -> ControlScreen(
                            repository = repository,
                            houses = houses,
                            selectedHouseId = selectedHouseId,
                            onSelectHouse = { selectedHouseId = it },
                        )
                        AppRoute.CAMERA -> CameraVisionScreen(
                            repository = repository,
                            houses = houses,
                            selectedHouseId = selectedHouseId,
                            onSelectHouse = { selectedHouseId = it },
                        )
                        AppRoute.AI_INSIGHTS -> AiInsightsScreen(
                            repository = repository,
                            houses = houses,
                            selectedHouseId = selectedHouseId,
                            onSelectHouse = { selectedHouseId = it },
                        )
                        AppRoute.FARMS -> FarmsHousesScreen(
                            repository = repository,
                            onHousesChanged = { housesVersion += 1 },
                            onOpenHouseIot = { houseId ->
                                selectedHouseId = houseId
                                currentRoute = AppRoute.IOT
                            },
                        )
                        AppRoute.FLOCKS -> FlocksScreen(
                            repository = repository,
                            houses = houses,
                            selectedHouseId = selectedHouseId,
                            onSelectHouse = { selectedHouseId = it },
                        )
                        AppRoute.CARE -> CareKnowledgeScreen(repository = repository)
                        AppRoute.REPORTS -> ReportsScreen(
                            repository = repository,
                            houses = houses,
                            selectedHouseId = selectedHouseId,
                            onSelectHouse = { selectedHouseId = it },
                        )
                        AppRoute.SETTINGS -> SettingsAdminScreen(
                            repository = repository,
                            sessionStore = sessionStore,
                            darkTheme = darkTheme,
                            onToggleTheme = onToggleTheme,
                            onLogout = onLogout,
                        )
                    }
                }
            }
        }
    }
}
