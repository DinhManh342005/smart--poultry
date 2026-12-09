package com.example.poultry.common.security;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.security")
public record SecurityProperties(List<String> corsAllowedOrigins, @Valid JwtProperties jwt,
		@Valid BootstrapAdminProperties bootstrapAdmin) {

	public record JwtProperties(@NotBlank @Size(min = 32) String secret, @Positive long accessTokenTtlSeconds,
			@NotBlank String issuer) {
	}

	public record BootstrapAdminProperties(boolean enabled, String username, String email, String password) {
	}

}
