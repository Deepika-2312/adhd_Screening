package com.example.example_1.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.example.example_1.model.*;

public interface ParentRepository extends JpaRepository<Parent, Long> {
}