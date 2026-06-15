package com.news.newsservices.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.kluniversity.newsapp.authservice.entity.User;


public interface UsersRepository extends JpaRepository<User, Long> {
    User findByEmail(String email);
}
