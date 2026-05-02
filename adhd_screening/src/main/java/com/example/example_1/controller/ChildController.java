package com.example.example_1.controller;

import org.springframework.web.bind.annotation.*;
import java.util.*;
import com.example.example_1.model.*;
import com.example.example_1.repository.*;

@RestController
@RequestMapping("/api/children")
@CrossOrigin
public class ChildController {

    private final ChildRepository childRepo;
    private final ParentRepository parentRepo;

    public ChildController(ChildRepository childRepo, ParentRepository parentRepo) {
        this.childRepo = childRepo;
        this.parentRepo = parentRepo;
    }

    @PostMapping("/{parentId}")
    public Child createChild(@PathVariable Long parentId, @RequestBody Child child) {
        Parent parent = parentRepo.findById(parentId).orElseThrow();
        child.setParent(parent);
        return childRepo.save(child);
    }

    @GetMapping("/parent/{parentId}")
    public List<Child> getChildren(@PathVariable Long parentId) {
        return childRepo.findByParentParentId(parentId);
    }
}