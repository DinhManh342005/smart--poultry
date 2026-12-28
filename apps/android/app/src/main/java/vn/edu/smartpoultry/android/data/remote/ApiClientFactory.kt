package vn.edu.smartpoultry.android.data.remote

import kotlinx.serialization.json.Json
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Response
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

object ApiClientFactory {
    val json: Json = Json {
        ignoreUnknownKeys = true
        coerceInputValues = true
        explicitNulls = false
        encodeDefaults = true
    }

    /**
     * Builds an OkHttpClient that attaches JWT Bearer auth, ngrok tunnel bypass header,
     * and triggers a single auto-logout callback when receiving 401 on authenticated requests.
     */
    fun buildOkHttpClient(
        tokenProvider: () -> String?,
        onUnauthorized: () -> Unit,
    ): OkHttpClient {
        val unauthorizedHandled = AtomicBoolean(false)
        val authInterceptor = Interceptor { chain ->
            val original = chain.request()
            val token = tokenProvider()
            val builder = original.newBuilder()
                .header("Accept", "application/json")
                .header("ngrok-skip-browser-warning", "true")

            val isLoginCall = original.url.encodedPath.endsWith("/auth/login")
            if (!token.isNullOrBlank() && !isLoginCall) {
                builder.header("Authorization", "Bearer $token")
            }

            val response: Response = chain.proceed(builder.build())
            if (response.code == 401 && !isLoginCall && !token.isNullOrBlank()) {
                if (unauthorizedHandled.compareAndSet(false, true)) {
                    onUnauthorized()
                }
            } else if (response.isSuccessful) {
                unauthorizedHandled.set(false)
            }
            response
        }

        return OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .addInterceptor(authInterceptor)
            .build()
    }

    fun buildApi(baseUrl: String, client: OkHttpClient): SmartPoultryApi {
        val normalized = baseUrl.trim().trimEnd('/') + "/"
        return Retrofit.Builder()
            .baseUrl(normalized)
            .client(client)
            .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
            .build()
            .create(SmartPoultryApi::class.java)
    }
}
