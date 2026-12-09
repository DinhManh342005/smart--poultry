package com.example.poultry.identity.service;

import java.time.Instant;
import java.util.List;

import com.example.poultry.common.security.SecurityProperties;
import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.domain.UserEntity;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

@Service
public class JwtTokenService {

	private final JwtEncoder jwtEncoder;

	private final SecurityProperties securityProperties;

	public JwtTokenService(JwtEncoder jwtEncoder, SecurityProperties securityProperties) {
		this.jwtEncoder = jwtEncoder;
		this.securityProperties = securityProperties;
	}

	public String issueAccessToken(UserEntity user, List<RoleCode> roles, Instant issuedAt) {
		long ttlSeconds = this.securityProperties.jwt().accessTokenTtlSeconds();
		Instant expiresAt = issuedAt.plusSeconds(ttlSeconds);
		JwtClaimsSet claims = JwtClaimsSet.builder()
			.issuer(this.securityProperties.jwt().issuer())
			.issuedAt(issuedAt)
			.expiresAt(expiresAt)
			.subject(user.getId())
			.claim("username", user.getUsername())
			.claim("roles", roles.stream().map(RoleCode::name).toList())
			.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		return this.jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
	}

	public long getAccessTokenTtlSeconds() {
		return this.securityProperties.jwt().accessTokenTtlSeconds();
	}

}
