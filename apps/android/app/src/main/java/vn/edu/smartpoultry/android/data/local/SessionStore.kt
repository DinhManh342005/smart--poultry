package vn.edu.smartpoultry.android.data.local

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import vn.edu.smartpoultry.android.BuildConfig

/**
 * Persists JWT token, backend server URL and user session metadata securely using
 * EncryptedSharedPreferences (with safe fallback on devices without KeyStore hardware).
 */
class SessionStore(context: Context) {
    private val prefs: SharedPreferences = createPrefs(context.applicationContext)

    var accessToken: String?
        get() = prefs.getString(KEY_ACCESS_TOKEN, null)
        set(value) = prefs.edit().putString(KEY_ACCESS_TOKEN, value).apply()

    var baseUrl: String
        get() = prefs.getString(KEY_BASE_URL, BuildConfig.DEFAULT_API_BASE_URL)
            ?.takeIf { it.isNotBlank() }
            ?: BuildConfig.DEFAULT_API_BASE_URL
        set(value) = prefs.edit().putString(KEY_BASE_URL, normalizeBaseUrl(value)).apply()

    var username: String?
        get() = prefs.getString(KEY_USERNAME, null)
        set(value) = prefs.edit().putString(KEY_USERNAME, value).apply()

    var roles: Set<String>
        get() = prefs.getStringSet(KEY_ROLES, emptySet()) ?: emptySet()
        set(value) = prefs.edit().putStringSet(KEY_ROLES, value).apply()

    var assignedHouseIds: Set<String>
        get() = prefs.getStringSet(KEY_ASSIGNED_HOUSES, emptySet()) ?: emptySet()
        set(value) = prefs.edit().putStringSet(KEY_ASSIGNED_HOUSES, value).apply()

    var darkMode: Boolean
        get() = prefs.getBoolean(KEY_DARK_MODE, true)
        set(value) = prefs.edit().putBoolean(KEY_DARK_MODE, value).apply()

    fun isLoggedIn(): Boolean = !accessToken.isNullOrBlank()

    fun clearSession() {
        prefs.edit()
            .remove(KEY_ACCESS_TOKEN)
            .remove(KEY_USERNAME)
            .remove(KEY_ROLES)
            .remove(KEY_ASSIGNED_HOUSES)
            .apply()
    }

    companion object {
        private const val PREF_FILE = "smart_poultry_secure_session"
        private const val KEY_ACCESS_TOKEN = "access_token"
        private const val KEY_BASE_URL = "api_base_url"
        private const val KEY_USERNAME = "username"
        private const val KEY_ROLES = "roles"
        private const val KEY_ASSIGNED_HOUSES = "assigned_houses"
        private const val KEY_DARK_MODE = "dark_mode"

        fun normalizeBaseUrl(raw: String): String {
            val trimmed = raw.trim().trimEnd('/')
            return when {
                trimmed.isEmpty() -> BuildConfig.DEFAULT_API_BASE_URL
                trimmed.endsWith("/api/v1") -> trimmed
                else -> "$trimmed/api/v1"
            }
        }

        private fun createPrefs(context: Context): SharedPreferences = runCatching {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                context,
                PREF_FILE,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
            )
        }.getOrElse {
            context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
        }
    }
}
