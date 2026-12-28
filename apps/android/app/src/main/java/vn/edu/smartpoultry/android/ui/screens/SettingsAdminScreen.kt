package vn.edu.smartpoultry.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import vn.edu.smartpoultry.android.core.Labels
import vn.edu.smartpoultry.android.data.local.SessionStore
import vn.edu.smartpoultry.android.data.model.AdminUserDto
import vn.edu.smartpoultry.android.data.model.AuditLogEntryDto
import vn.edu.smartpoultry.android.data.repository.PoultryRepository
import vn.edu.smartpoultry.android.ui.components.BadgeTone
import vn.edu.smartpoultry.android.ui.components.GlassCard
import vn.edu.smartpoultry.android.ui.components.GlassSubtile
import vn.edu.smartpoultry.android.ui.components.StatusBadge
import vn.edu.smartpoultry.android.ui.theme.LocalGlassColors

@Composable
fun SettingsAdminScreen(
    repository: PoultryRepository,
    sessionStore: SessionStore,
    darkTheme: Boolean,
    onToggleTheme: () -> Unit,
    onLogout: () -> Unit,
) {
    val glass = LocalGlassColors.current
    val scope = rememberCoroutineScope()
    val isAdmin = repository.isAdmin()

    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var users by remember { mutableStateOf<List<AdminUserDto>>(emptyList()) }
    var auditLogs by remember { mutableStateOf<List<AuditLogEntryDto>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load() {
        scope.launch {
            error = null
            runCatching { repository.getCurrentProfile() }.onSuccess { p ->
                fullName = p.fullName ?: ""
                email = p.email ?: ""
            }
            if (isAdmin) {
                users = runCatching { repository.listAdminUsers() }.getOrDefault(emptyList())
                auditLogs = runCatching { repository.listAuditLogs() }.getOrDefault(emptyList())
            }
        }
    }

    LaunchedEffect(Unit) { load() }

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
                Text("Cài đặt & Quản trị", color = glass.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                IconButton(onClick = { load() }) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Làm mới", tint = glass.primaryAccent)
                }
            }
        }

        if (!feedback.isNullOrBlank()) {
            item { StatusBadge(text = feedback!!, tone = BadgeTone.NORMAL, modifier = Modifier.fillMaxWidth()) }
        }
        if (!error.isNullOrBlank()) {
            item { StatusBadge(text = error!!, tone = BadgeTone.CRITICAL, modifier = Modifier.fillMaxWidth()) }
        }

        // App Appearance & Connection
        item {
            GlassCard(modifier = Modifier.fillMaxWidth()) {
                Text("Giao diện & Kết nối", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Chế độ tối (Dark Nocturne Glass)", color = glass.textPrimary, fontSize = 13.sp)
                        Text("Đồng bộ chuẩn Smart Poultry Glass UI", color = glass.textMuted, fontSize = 11.sp)
                    }
                    Switch(checked = darkTheme, onCheckedChange = { onToggleTheme() })
                }
                Text("Máy chủ API: ${sessionStore.baseUrl}", color = glass.textMuted, fontSize = 11.sp)
            }
        }

        // User Profile
        item {
            GlassCard(modifier = Modifier.fillMaxWidth()) {
                Text("Hồ sơ tài khoản (${sessionStore.username ?: ""})", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Họ và tên") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        enabled = !busy,
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = glass.primaryAccent, contentColor = Color.White),
                        onClick = {
                            scope.launch {
                                busy = true
                                error = null
                                try {
                                    repository.updateMyProfile(
                                        email = email.trim().ifBlank { null },
                                        fullName = fullName.trim().ifBlank { null },
                                        phone = null,
                                    )
                                    feedback = "Đã cập nhật hồ sơ cá nhân"
                                } catch (ex: Exception) {
                                    error = ex.message
                                } finally {
                                    busy = false
                                }
                            }
                        },
                    ) { Text("Lưu hồ sơ") }
                    OutlinedButton(shape = RoundedCornerShape(999.dp), onClick = onLogout) {
                        Text("Đăng xuất")
                    }
                }
            }
        }

        if (isAdmin) {
            item {
                Text("Quản lý người dùng (${users.size})", color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
            }
            items(users, key = { it.id }) { u ->
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${u.username} · ${u.fullName ?: "—"}", color = glass.textPrimary, fontWeight = FontWeight.Bold)
                            Text(
                                text = u.roles.joinToString(", ") { Labels.role(it) },
                                color = glass.textMuted,
                                fontSize = 12.sp,
                            )
                        }
                        StatusBadge(
                            text = if (u.isLocked) "Đã khoá" else if (u.isActive) "Hoạt động" else "Tắt",
                            tone = if (u.isLocked) BadgeTone.CRITICAL else BadgeTone.NORMAL,
                        )
                    }
                    if (u.username != sessionStore.username) {
                        OutlinedButton(
                            enabled = !busy,
                            shape = RoundedCornerShape(999.dp),
                            onClick = {
                                scope.launch {
                                    busy = true
                                    try {
                                        repository.updateAdminUserStatus(u.id, isActive = u.isActive, isLocked = !u.isLocked)
                                        feedback = if (u.isLocked) "Đã mở khoá ${u.username}" else "Đã khoá ${u.username}"
                                        load()
                                    } catch (ex: Exception) {
                                        error = ex.message
                                    } finally {
                                        busy = false
                                    }
                                }
                            },
                        ) { Text(if (u.isLocked) "Mở khoá" else "Khoá tài khoản", fontSize = 12.sp) }
                    }
                }
            }

            item {
                Text("Nhật ký kiểm toán (${auditLogs.size})", color = glass.textPrimary, fontWeight = FontWeight.SemiBold)
            }
            items(auditLogs.take(15), key = { it.id }) { log ->
                GlassSubtile(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${log.action} · ${log.resourceType}", color = glass.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                            Text("${log.actorId ?: log.actorType} · ${log.createdAt}", color = glass.textMuted, fontSize = 10.sp)
                        }
                        StatusBadge(
                            text = Labels.auditOutcome(log.outcome),
                            tone = when (log.outcome.uppercase()) {
                                "SUCCESS" -> BadgeTone.NORMAL
                                "DENIED" -> BadgeTone.ATTENTION
                                else -> BadgeTone.CRITICAL
                            },
                        )
                    }
                }
            }
        }
    }
}
