package com.example.poultry.media.storage;

import com.example.poultry.media.config.MediaProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class MediaStorageConfig {

	@Bean
	MediaStorage mediaStorage(MediaProperties mediaProperties) {
		if (mediaProperties.isS3Enabled()) {
			return new S3MediaStorage(mediaProperties.s3());
		}
		return new LocalMediaStorage(mediaProperties);
	}

}
