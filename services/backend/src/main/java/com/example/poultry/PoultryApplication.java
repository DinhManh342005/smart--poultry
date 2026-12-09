package com.example.poultry;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class PoultryApplication {

	public static void main(String[] args) {
		SpringApplication.run(PoultryApplication.class, args);
	}

}