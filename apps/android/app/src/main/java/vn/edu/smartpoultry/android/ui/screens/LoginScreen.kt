package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.AmbientGlassBackdrop
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors

@Composable
fun LoginScreen(
    repository: PoultryRepository,
    initialBaseUrl: String,
    darkTheme: Boolean,
    sessionExpiredNotice: String?,
    onToggleTheme: () -> Unit,
    onLoginSuccess: () -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()

    var serverUrl by remember { mutableStateOf(initialBaseUrl) }
    var username by remember { mutableStateOf("admin") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf(sessionExpiredNotice) }

    AmbientGlassBackdrop {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 32.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        text = "SMART POULTRY",
                        color = glass.primaryText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.4.sp,
                    )
                    Text(
                        text = "Giám sát & Điều khiển",
                        color = glass.textPrimary,
                        fontSize = 24.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
                IconButton(onClick = onToggleTheme) {
                    Icon(
                        imageVector = if (darkTheme) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                        contentDescription = "Đổi giao diện Sáng/Tối",
                        tint = if (darkTheme) glass.warmHighlight else glass.cold,
                    )
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            GlassCard(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = "Đăng nhập hệ thống",
                    color = glass.textPrimary,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = "Kết nối trực tiếp Backend Docker qua Emulator (10.0.2.2) hoặc Cloudflare Tunnel.",
                    color = glass.textMuted,
                    fontSize = 12.sp,
                )

                if (!errorMessage.isNullOrBlank()) {
                    StatusBadge(
                        text = errorMessage!!,
                        tone = BadgeTone.CRITICAL,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                OutlinedTextField(
                    value = serverUrl,
                    onValueChange = { serverUrl = it },
                    label = { Text("Địa chỉ Backend API") },
                    placeholder = { Text("http://10.0.2.2:8080/api/v1") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                )

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = serverUrl.contains("10.0.2.2"),
                        onClick = { serverUrl = "http://10.0.2.2:8080/api/v1" },
                        label = { Text("Emulator", fontSize = 11.sp) },
                    )
                    FilterChip(
                        selected = serverUrl.startsWith("http://192.168."),
                        onClick = { serverUrl = "http://192.168.1.10:8080/api/v1" },
                        label = { Text("LAN Wi-Fi", fontSize = 11.sp) },
                    )
                    FilterChip(
                        selected = serverUrl.startsWith("https://"),
                        onClick = { serverUrl = "https://your-tunnel.trycloudflare.com/api/v1" },
                        label = { Text("Tunnel HTTPS", fontSize = 11.sp) },
                    )
                }

                OutlinedTextField(
                    value = username,
                    onValueChange = { username = it },
                    label = { Text("Tên đăng nhập") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                )

                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Mật khẩu") },
                    singleLine = true,
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    trailingIcon = {
                        IconButton(onClick = { showPassword = !showPassword }) {
                            Icon(
                                imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                contentDescription = "Hiện/ẩn mật khẩu",
                            )
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                )

                Text(
                    text = "Điền nhanh tài khoản kiểm thử (Dev)",
                    color = glass.textMuted,
                    fontSize = 11.sp,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    listOf(
                        Triple("Admin", "admin", "AdminLocal123!"),
                        Triple("Manager", "manager", "manager"),
                        Triple("Staff", "staff", "staff"),
                    ).forEach { (label, u, p) ->
                        FilterChip(
                            selected = username == u,
                            onClick = {
                                username = u
                                password = p
                                errorMessage = null
                            },
                            label = { Text(label, fontSize = 11.sp) },
                        )
                    }
                }

                Spacer(modifier = Modifier.height(4.dp))

                Button(
                    onClick = {
                        if (username.isBlank() || password.isBlank()) {
                            errorMessage = "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu"
                            return@Button
                        }
                        scope.launch {
                            loading = true
                            errorMessage = null
                            try {
                                repository.updateServerUrl(serverUrl)
                                repository.login(username, password)
                                onLoginSuccess()
                            } catch (ex: Exception) {
                                errorMessage = ex.message ?: "Đăng nhập thất bại"
                            } finally {
                                loading = false
                            }
                        }
                    },
                    enabled = !loading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = glass.primaryAccent,
                        contentColor = glass.primaryOnAccent,
                    ),
                ) {
                    if (loading) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(18.dp),
                            strokeWidth = 2.dp,
                            color = glass.primaryOnAccent,
                        )
                    } else {
                        Text("Đăng nhập", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
