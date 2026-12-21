package vn.edu.smartpoultry.android.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.Sensors
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.local.SessionStore
import vn.edu.smartpoultry.android.data.model.HouseDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.AmbientGlassBackdrop
import vn.edu.smartpoultry.android.ui.screens.CameraVisionScreen
import vn.edu.smartpoultry.android.ui.screens.ControlScreen
import vn.edu.smartpoultry.android.ui.screens.DashboardScreen
import vn.edu.smartpoultry.android.ui.screens.IotAlertsScreen
import vn.edu.smartpoultry.android.ui.screens.LoginScreen
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors
import vn.edu.smartpoultry.android.ui.theme.SmartPoultryTheme

private enum class AppTab(val label: String, val icon: ImageVector) {
    DASHBOARD("Tổng quan", Icons.Rounded.Dashboard),
    IOT("IoT", Icons.Rounded.Sensors),
    CONTROL("Điều khiển", Icons.Rounded.Tune),
    CAMERA("Camera AI", Icons.Rounded.CameraAlt),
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
    var currentTab by remember { mutableStateOf(AppTab.DASHBOARD) }
    var houses by remember { mutableStateOf<List<HouseDto>>(emptyList()) }
    var selectedHouseId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        runCatching { repository.listHouses() }.onSuccess { list ->
            houses = list
            if (selectedHouseId == null && list.isNotEmpty()) {
                selectedHouseId = list.first().id
            }
        }
    }

    AmbientGlassBackdrop {
        Scaffold(
            containerColor = Color.Transparent,
            topBar = {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 16.dp, vertical = 8.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(glass.glassChrome)
                        .border(1.dp, glass.borderTop, RoundedCornerShape(999.dp))
                        .padding(horizontal = 16.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Smart Poultry", color = glass.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        val roleLabel = sessionStore.roles.firstOrNull()?.let { Labels.role(it) } ?: ""
                        Text(
                            text = "${sessionStore.username ?: ""} · $roleLabel",
                            color = glass.textMuted,
                            fontSize = 11.sp,
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = onToggleTheme) {
                            Icon(
                                imageVector = if (darkTheme) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                contentDescription = "Đổi Sáng/Tối",
                                tint = glass.warmHighlight,
                            )
                        }
                        IconButton(onClick = onLogout) {
                            Icon(
                                imageVector = Icons.Rounded.Logout,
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
                    NavigationBar(containerColor = Color.Transparent, tonalElevation = 0.dp) {
                        AppTab.entries.forEach { tab ->
                            NavigationBarItem(
                                selected = currentTab == tab,
                                onClick = { currentTab = tab },
                                icon = { Icon(tab.icon, contentDescription = tab.label) },
                                label = { Text(tab.label, fontSize = 11.sp) },
                            )
                        }
                    }
                }
            },
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
            ) {
                when (currentTab) {
                    AppTab.DASHBOARD -> DashboardScreen(
                        repository = repository,
                        onOpenHouseIot = { houseId ->
                            selectedHouseId = houseId
                            currentTab = AppTab.IOT
                        },
                        onOpenHouseControl = { houseId ->
                            selectedHouseId = houseId
                            currentTab = AppTab.CONTROL
                        },
                    )
                    AppTab.IOT -> IotAlertsScreen(
                        repository = repository,
                        houses = houses,
                        selectedHouseId = selectedHouseId,
                        onSelectHouse = { selectedHouseId = it },
                    )
                    AppTab.CONTROL -> ControlScreen(
                        repository = repository,
                        houses = houses,
                        selectedHouseId = selectedHouseId,
                        onSelectHouse = { selectedHouseId = it },
                    )
                    AppTab.CAMERA -> CameraVisionScreen(
                        repository = repository,
                        houses = houses,
                        selectedHouseId = selectedHouseId,
                        onSelectHouse = { selectedHouseId = it },
                    )
                }
            }
        }
    }
}
