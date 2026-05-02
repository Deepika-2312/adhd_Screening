package com.example.example_1.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.example.example_1.model.*;
import java.util.List;

public interface ChildRepository extends JpaRepository<Child, Long> {
    List<Child> findByParentParentId(Long parentId);
}