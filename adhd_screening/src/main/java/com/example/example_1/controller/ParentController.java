package com.example.example_1.controller;

import org.springframework.web.bind.annotation.*;
import java.util.*;
import com.example.example_1.model.*;
import com.example.example_1.repository.*;

@RestController
@RequestMapping("/api/parents")
@CrossOrigin
public class ParentController {

    private final ParentRepository repo;

    public ParentController(ParentRepository repo) {
        this.repo = repo;
    }

    @PostMapping
    public Parent create(@RequestBody Parent parent) {
        return repo.save(parent);
    }

    @GetMapping
    public List<Parent> getAll() {
        return repo.findAll();
    }
}