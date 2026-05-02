package com.example.example_1.model;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;

@Entity
public class GameResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long resultId;

    private int attentionScore;
    private int impulseScore;
    private int memoryScore;
    private int overallScore;

    private String riskLevel;

    private int hits;
    private int falseAlarms;
    private int misses;
    private int avgReactionTime;
    private int rtVariability;

    private int pairs;
    private int moves;
    private int mismatches;
    private float durationSeconds;

    @JsonIgnore   // Back-reference: prevents GameResult -> Child -> GameResult -> ...
    @ManyToOne
    @JoinColumn(name = "child_id")
    private Child child;

    // GETTERS & SETTERS

    public Long getResultId() {
        return resultId;
    }

    public void setResultId(Long resultId) {
        this.resultId = resultId;
    }

    public int getAttentionScore() {
        return attentionScore;
    }

    public void setAttentionScore(int attentionScore) {
        this.attentionScore = attentionScore;
    }

    public int getImpulseScore() {
        return impulseScore;
    }

    public void setImpulseScore(int impulseScore) {
        this.impulseScore = impulseScore;
    }

    public int getMemoryScore() {
        return memoryScore;
    }

    public void setMemoryScore(int memoryScore) {
        this.memoryScore = memoryScore;
    }

    public int getOverallScore() {
        return overallScore;
    }

    public void setOverallScore(int overallScore) {
        this.overallScore = overallScore;
    }

    public String getRiskLevel() {
        return riskLevel;
    }

    public void setRiskLevel(String riskLevel) {
        this.riskLevel = riskLevel;
    }

    public int getHits() {
        return hits;
    }

    public void setHits(int hits) {
        this.hits = hits;
    }

    public int getFalseAlarms() {
        return falseAlarms;
    }

    public void setFalseAlarms(int falseAlarms) {
        this.falseAlarms = falseAlarms;
    }

    public int getMisses() {
        return misses;
    }

    public void setMisses(int misses) {
        this.misses = misses;
    }

    public int getAvgReactionTime() {
        return avgReactionTime;
    }

    public void setAvgReactionTime(int avgReactionTime) {
        this.avgReactionTime = avgReactionTime;
    }

    public int getRtVariability() {
        return rtVariability;
    }

    public void setRtVariability(int rtVariability) {
        this.rtVariability = rtVariability;
    }

    public int getPairs() {
        return pairs;
    }

    public void setPairs(int pairs) {
        this.pairs = pairs;
    }

    public int getMoves() {
        return moves;
    }

    public void setMoves(int moves) {
        this.moves = moves;
    }

    public int getMismatches() {
        return mismatches;
    }

    public void setMismatches(int mismatches) {
        this.mismatches = mismatches;
    }

    public float getDurationSeconds() {
        return durationSeconds;
    }

    public void setDurationSeconds(float durationSeconds) {
        this.durationSeconds = durationSeconds;
    }

    public Child getChild() {
        return child;
    }

    public void setChild(Child child) {
        this.child = child;
    }
}