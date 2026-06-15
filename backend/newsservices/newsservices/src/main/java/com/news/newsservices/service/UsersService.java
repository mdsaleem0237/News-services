package com.news.newsservices.service;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.kluniversity.newsapp.authservice.entity.User;
import com.news.newsservices.repository.UsersRepository;
import com.news.newsservices.security.JwtUtil;

@Service
public class UsersService {

    @Autowired
    UsersRepository repo;

    @Autowired
    JwtUtil jwtUtil;

    public User addUser(User user) {
        return repo.save(user);
    }

    public User register(User user) {
        user.setUserId(null);
        user.setRoleId(1);
        user.setActive(true);

        return repo.save(user);
    }

    public List<User> getAllUsers() {
        return repo.findAll();
    }

    public User getUserById(Long id) {
        return repo.findById(id).orElse(null);
    }

    public String deleteUser(Long id) {
        repo.deleteById(id);
        return "Deleted successfully";
    }

    public Map<String, Object> login(String email, String password) {
        User user = repo.findByEmail(email);

        if (user == null) {
            return Map.of("error", "User not found");
        }

        if (!password.equals(user.getPassword())) {
            return Map.of("error", "Invalid password");
        }

        String token = jwtUtil.generateToken(email, user.getRoleId());

        return Map.of(
                "token", token,
                "role_id", user.getRoleId()
        );
    }

    public User updateUserWithoutRole(Long id, User incomingUser) {
        User user = repo.findById(id).orElse(null);

        if (user == null) {
            return null;
        }

        if (incomingUser.getFullname() != null) {
            user.setFullname(incomingUser.getFullname());
        }
        if (incomingUser.getPhone() != null) {
            user.setPhone(incomingUser.getPhone());
        }
        if (incomingUser.getEmail() != null) {
            user.setEmail(incomingUser.getEmail());
        }
        if (incomingUser.getPassword() != null) {
            user.setPassword(incomingUser.getPassword());
        }
        if (incomingUser.getActive() != null) {
            user.setActive(incomingUser.getActive());
        }

        return repo.save(user);
    }

    public User updateUserStatus(Long id, Boolean active) {
        User user = repo.findById(id).orElse(null);

        if (user == null || active == null) {
            return null;
        }

        user.setActive(active);
        return repo.save(user);
    }
}
