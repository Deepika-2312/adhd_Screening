package com.example.example_1.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.example.example_1.model.*;
import java.util.List;

public interface GameResultRepository extends JpaRepository<GameResult, Long> {
    List<GameResult> findByChildChildId(Long childId);
}