package com.example.poultry.common.security;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.List;
import java.util.stream.Collectors;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.ApiError;
import com.example.poultry.common.response.ApiResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

	@Bean
	public SecurityFilterChain securityFilterChain(HttpSecurity http, ObjectMapper objectMapper,
			JwtAuthenticationConverter jwtAuthenticationConverter) throws Exception {
		http.csrf(AbstractHttpConfigurer::disable)
			.cors(Customizer.withDefaults())
			.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
			.authorizeHttpRequests(auth -> auth
				.requestMatchers("/api/v1/health", "/api/v1/health/ready", "/api/v1/auth/login",
						"/api/v1/iot/telemetry", "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html")
				.permitAll()
				.requestMatchers(HttpMethod.GET, "/api/v1/simulation/clock")
				.permitAll()
				.requestMatchers(HttpMethod.GET, "/api/v1/devices/*/commands/pending")
				.permitAll()
				.requestMatchers(HttpMethod.POST, "/api/v1/devices/*/commands/*/ack")
				.permitAll()
				.anyRequest()
				.authenticated())
			.oauth2ResourceServer(
					oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter))
						.authenticationEntryPoint((request, response, ex) -> writeErrorResponse(response, objectMapper,
								HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHENTICATED, "Invalid or missing access token")))
			.exceptionHandling(exceptions -> exceptions
				.authenticationEntryPoint((request, response, ex) -> writeErrorResponse(response, objectMapper,
						HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHENTICATED, "Authentication is required"))
				.accessDeniedHandler(
						(request, response, ex) -> writeErrorResponse(response, objectMapper, HttpStatus.FORBIDDEN,
								ErrorCode.FORBIDDEN, "You do not have permission to perform this action")));
		return http.build();
	}

	@Bean
	public PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

	@Bean
	public JwtEncoder jwtEncoder(SecurityProperties securityProperties) {
		SecretKey key = hmacKey(securityProperties.jwt().secret());
		return new NimbusJwtEncoder(new ImmutableSecret<>(key));
	}

	@Bean
	public JwtDecoder jwtDecoder(SecurityProperties securityProperties) {
		SecretKey key = hmacKey(securityProperties.jwt().secret());
		return NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
	}

	@Bean
	public JwtAuthenticationConverter jwtAuthenticationConverter() {
		JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
		converter.setJwtGrantedAuthoritiesConverter(this::extractAuthorities);
		return converter;
	}

	@Bean
	public CorsConfigurationSource corsConfigurationSource(SecurityProperties securityProperties) {
		CorsConfiguration config = new CorsConfiguration();
		List<String> origins = securityProperties.corsAllowedOrigins();
		config.setAllowedOrigins((origins == null || origins.isEmpty()) ? List.of("http://localhost:5173") : origins);
		config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
		config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Idempotency-Key", "X-Request-Id",
				"X-Device-Token", "ngrok-skip-browser-warning"));
		config.setAllowCredentials(true);
		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/**", config);
		return source;
	}

	private Collection<GrantedAuthority> extractAuthorities(Jwt jwt) {
		List<String> roles = jwt.getClaimAsStringList("roles");
		if (roles == null) {
			return List.of();
		}
		return roles.stream()
			.map(role -> new SimpleGrantedAuthority("ROLE_" + role))
			.collect(Collectors.toUnmodifiableList());
	}

	private SecretKey hmacKey(String secret) {
		return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
	}

	private void writeErrorResponse(HttpServletResponse response, ObjectMapper objectMapper, HttpStatus status,
			ErrorCode errorCode, String message) throws IOException {
		response.setStatus(status.value());
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.setCharacterEncoding(StandardCharsets.UTF_8.name());
		ApiResponse<Void> body = ApiResponse.failure(ApiError.of(errorCode.name(), message), null);
		objectMapper.writeValue(response.getWriter(), body);
	}

}
