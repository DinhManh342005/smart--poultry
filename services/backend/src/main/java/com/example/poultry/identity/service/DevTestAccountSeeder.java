package com.example.poultry.identity.service;

import java.util.List;

import com.example.poultry.identity.domain.RoleCode;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(20)
@ConditionalOnProperty(name = "app.security.dev-seed-accounts.enabled", havingValue = "true")
public class DevTestAccountSeeder implements ApplicationRunner {

	private final IdentityService identityService;

	public DevTestAccountSeeder(IdentityService identityService) {
		this.identityService = identityService;
	}

	@Override
	public void run(ApplicationArguments args) {
		this.identityService.ensureDevAccount("admin", "admin@smartpoultry.local", "admin", "Quản trị viên (Dev)",
				RoleCode.ADMIN, List.of());
		this.identityService.ensureDevAccount("manager", "manager@smartpoultry.local", "manager",
				"Quản lý trang trại (Dev)", RoleCode.FARM_MANAGER,
				List.of("house-a-01", "house-b-01", "house-c-01", "house-d-01"));
		this.identityService.ensureDevAccount("staff", "staff@smartpoultry.local", "staff", "Nhân viên chuồng (Dev)",
				RoleCode.STAFF, List.of("house-a-01", "house-b-01"));
	}

}
