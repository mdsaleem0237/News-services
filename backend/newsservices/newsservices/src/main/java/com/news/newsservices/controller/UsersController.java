package com.news.newsservices.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import com.kluniversity.newsapp.authservice.entity.User;
import com.news.newsservices.service.UsersService;
import jakarta.validation.Valid;

import java.util.List;
import java.util.Map;

@RestController
public class UsersController {

    @Autowired
    UsersService service;

    @PostMapping("/users/add")
    public User addUser(@RequestBody User user) {
        return service.addUser(user);
    }

    @GetMapping("/users/all")
    public List<User> getAllUsers() {
        return service.getAllUsers();
    }

    @GetMapping("/api/users")
    public List<User> getApiUsers() {
        return service.getAllUsers();
    }

    @GetMapping("/users/{id}")
    public User getUserById(@PathVariable Long id) {
        return service.getUserById(id);
    }

    @DeleteMapping("/users/{id}")
    public String deleteUser(@PathVariable Long id) {
        return service.deleteUser(id);
    }

    @PutMapping("/users/{id}")
    public User updateUser(@PathVariable Long id, @RequestBody User user) {
        return service.updateUserWithoutRole(id, user);
    }

    @PutMapping("/api/users/{id}/status")
    public User updateUserStatus(@PathVariable Long id, @RequestBody Map<String, Boolean> status) {
        return service.updateUserStatus(id, status.get("is_active"));
    }

    @PostMapping("/api/auth/signin")
    public Map<String, Object> signin(@RequestBody User user) {
        return service.login(user.getEmail(), user.getPassword());
    }

    @PostMapping("/api/auth/signup")
    public User signup(@Valid @RequestBody User user) {
        return service.register(user);
    }
}
