package com.news.newsservices;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.persistence.autoconfigure.EntityScan;

@SpringBootApplication
@EntityScan(basePackages = "com.kluniversity.newsapp.authservice.entity")
public class NewsservicesApplication {

	public static void main(String[] args) {
		SpringApplication.run(NewsservicesApplication.class, args);
	}

}
