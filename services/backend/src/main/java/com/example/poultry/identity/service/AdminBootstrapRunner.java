package com.example.poultry.identity.service;

import com.example.poultry.common.security.SecurityProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class AdminBootstrapRunner implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

	private final SecurityProperties securityProperties;

	private final IdentityService identityService;

	public AdminBootstrapRunner(SecurityProperties securityProperties, IdentityService identityService) {
		this.securityProperties = securityProperties;
		this.identityService = identityService;
	}

	@Override
	public void run(ApplicationArguments args) {
		SecurityProperties.BootstrapAdminProperties bootstrap = this.securityProperties.bootstrapAdmin();
		if (bootstrap == null || !bootstrap.enabled()) {
			return;
		}
		if (bootstrap.password() == null || bootstrap.password().isBlank()) {
			log.warn("Bootstrap admin is enabled but BOOTSTRAP_ADMIN_PASSWORD is empty; skipping");
			return;
		}
		this.identityService.ensureBootstrapAdmin(bootstrap.username(), bootstrap.email(), bootstrap.password());
	}

}
