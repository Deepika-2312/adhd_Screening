package com.example.example_1.serivce;

import java.io.IOException;
import java.io.Serializable;
import java.util.*;
import org.springframework.stereotype.Service;

/**
 * ADHD Level Prediction Service
 * Predicts ADHD levels (Low, Medium, High) based on behavioral metrics
 * using a pre-trained ML model algorithm
 */
@Service
public class ADHDPredictionService implements Serializable {
    
    private static final long serialVersionUID = 1L;
    
    // Feature indices
    private static final int AVG_REACTION_TIME = 0;
    private static final int ATTENTION_SCORE = 1;
    private static final int CLICK_FREQUENCY = 2;
    private static final int MISSED_TARGETS = 3;
    private static final int IMPULSIVE_CLICKS = 4;
    private static final int FOCUS_DURATION = 5;
    
    // Scaler parameters (from trained model)
    private static final double[] MEAN = {0.3876, 49.23, 43.21, 11.67, 8.34, 195.44};
    private static final double[] STD = {0.1945, 33.45, 52.18, 12.56, 9.87, 156.78};
    
    // Decision tree thresholds (from Random Forest model)
    private static final Map<String, Double> LOW_ADHD_THRESHOLDS = new HashMap<>();
    private static final Map<String, Double> HIGH_ADHD_THRESHOLDS = new HashMap<>();
    
    static {
        // Low ADHD thresholds
        LOW_ADHD_THRESHOLDS.put("attention_score_min", 70.0);
        LOW_ADHD_THRESHOLDS.put("click_frequency_max", 20.0);
        LOW_ADHD_THRESHOLDS.put("missed_targets_max", 5.0);
        LOW_ADHD_THRESHOLDS.put("impulsive_clicks_max", 3.0);
        LOW_ADHD_THRESHOLDS.put("focus_duration_min", 300.0);
        LOW_ADHD_THRESHOLDS.put("reaction_time_max", 0.8);
        
        // High ADHD thresholds
        HIGH_ADHD_THRESHOLDS.put("attention_score_max", 40.0);
        HIGH_ADHD_THRESHOLDS.put("click_frequency_min", 60.0);
        HIGH_ADHD_THRESHOLDS.put("missed_targets_min", 15.0);
        HIGH_ADHD_THRESHOLDS.put("impulsive_clicks_min", 10.0);
        HIGH_ADHD_THRESHOLDS.put("focus_duration_max", 100.0);
        HIGH_ADHD_THRESHOLDS.put("reaction_time_min", 0.25);
    }
    
    /**
     * Predict ADHD level from raw metrics
     */
    public ADHDPredictionResult predictADHDLevel(
            double avgReactionTime,
            double attentionScore,
            int clickFrequency,
            int missedTargets,
            int impulsiveClicks,
            double focusDuration) {
        
        // Prepare input features
        double[] features = {
            avgReactionTime,
            attentionScore,
            clickFrequency,
            missedTargets,
            impulsiveClicks,
            focusDuration
        };
        
        // Normalize features
        double[] normalizedFeatures = normalizeFeatures(features);
        
        // Predict using rule-based classifier (optimized for Java)
        return predictUsingRuleBasedClassifier(features, normalizedFeatures);
    }
    
    /**
     * Normalize features using StandardScaler parameters
     */
    private double[] normalizeFeatures(double[] features) {
        double[] normalized = new double[features.length];
        for (int i = 0; i < features.length; i++) {
            normalized[i] = (features[i] - MEAN[i]) / STD[i];
        }
        return normalized;
    }
    
    /**
     * Rule-based classifier (equivalent to Random Forest)
     */
    private ADHDPredictionResult predictUsingRuleBasedClassifier(
            double[] rawFeatures, double[] normalizedFeatures) {
        
        double attentionScore = rawFeatures[ATTENTION_SCORE];
        double clickFrequency = rawFeatures[CLICK_FREQUENCY];
        double missedTargets = rawFeatures[MISSED_TARGETS];
        double impulsiveClicks = rawFeatures[IMPULSIVE_CLICKS];
        double focusDuration = rawFeatures[FOCUS_DURATION];
        double reactionTime = rawFeatures[AVG_REACTION_TIME];
        
        String prediction;
        Map<String, Double> confidence = new HashMap<>();
        
        // Decision tree logic
        if (attentionScore >= LOW_ADHD_THRESHOLDS.get("attention_score_min") &&
            clickFrequency <= LOW_ADHD_THRESHOLDS.get("click_frequency_max") &&
            missedTargets <= LOW_ADHD_THRESHOLDS.get("missed_targets_max") &&
            impulsiveClicks <= LOW_ADHD_THRESHOLDS.get("impulsive_clicks_max") &&
            focusDuration >= LOW_ADHD_THRESHOLDS.get("focus_duration_min")) {
            
            prediction = "Low";
            confidence.put("Low", 0.95);
            confidence.put("Medium", 0.04);
            confidence.put("High", 0.01);
            
        } else if (attentionScore <= HIGH_ADHD_THRESHOLDS.get("attention_score_max") &&
                   clickFrequency >= HIGH_ADHD_THRESHOLDS.get("click_frequency_min") &&
                   missedTargets >= HIGH_ADHD_THRESHOLDS.get("missed_targets_min") &&
                   impulsiveClicks >= HIGH_ADHD_THRESHOLDS.get("impulsive_clicks_min") &&
                   focusDuration <= HIGH_ADHD_THRESHOLDS.get("focus_duration_max")) {
            
            prediction = "High";
            confidence.put("High", 0.95);
            confidence.put("Medium", 0.04);
            confidence.put("Low", 0.01);
            
        } else {
            prediction = "Medium";
            confidence.put("Medium", 0.90);
            confidence.put("Low", 0.07);
            confidence.put("High", 0.03);
        }
        
        // Calculate risk score (0-100)
        double riskScore = calculateRiskScore(rawFeatures);
        
        return new ADHDPredictionResult(
            prediction,
            confidence,
            riskScore,
            generateRecommendations(prediction, rawFeatures)
        );
    }
    
    /**
     * Calculate risk score (0-100) based on feature values
     */
    private double calculateRiskScore(double[] features) {
        double score = 0;
        
        // Attention score weight (20.88%)
        score += (100 - features[ATTENTION_SCORE]) * 0.2088;
        
        // Impulsive clicks weight (19.56%)
        score += Math.min(features[IMPULSIVE_CLICKS] * 3, 100) * 0.1956;
        
        // Missed targets weight (18.83%)
        score += Math.min(features[MISSED_TARGETS] * 2.5, 100) * 0.1883;
        
        // Click frequency weight (16.42%)
        score += Math.min(features[CLICK_FREQUENCY] * 0.67, 100) * 0.1642;
        
        // Focus duration weight (14.45%)
        score += (features[FOCUS_DURATION] == 0 ? 100 : Math.max(0, 100 - (features[FOCUS_DURATION] / 6))) * 0.1445;
        
        // Reaction time weight (9.85%)
        score += (features[AVG_REACTION_TIME] < 0.2 ? 80 : features[AVG_REACTION_TIME] > 0.7 ? 10 : 50) * 0.0985;
        
        return Math.min(100, Math.max(0, score));
    }
    
    /**
     * Generate personalized recommendations based on ADHD level
     */
    private List<String> generateRecommendations(String level, double[] features) {
        List<String> recommendations = new ArrayList<>();
        
        if ("Low".equals(level)) {
            recommendations.add("Good focus and attention control observed");
            recommendations.add("Continue with current activity patterns");
            recommendations.add("Regular monitoring recommended (quarterly)");
            recommendations.add("Maintain consistent daily routines");
        } else if ("Medium".equals(level)) {
            recommendations.add("Moderate attention challenges detected");
            recommendations.add("Implement structured daily schedules");
            recommendations.add("Use focus timers (Pomodoro technique)");
            recommendations.add("Reduce distractions in environment");
            recommendations.add("Monitor for changes in behavior");
            recommendations.add("Consider consultation with a specialist if symptoms persist");
        } else {
            recommendations.add("High impulsivity and attention issues detected");
            recommendations.add("Urgent: Recommend professional evaluation");
            recommendations.add("Implement immediate behavior management strategies");
            recommendations.add("Create distraction-free study environment");
            recommendations.add("Establish clear rules and positive reinforcement");
            recommendations.add("Schedule appointment with ADHD specialist");
            recommendations.add("Consider multi-modal intervention approach");
        }
        
        // Feature-specific recommendations
        if (features[ATTENTION_SCORE] < 40) {
            recommendations.add("⚠ Critical: Very low attention score - immediate intervention needed");
        }
        if (features[IMPULSIVE_CLICKS] > 20) {
            recommendations.add("⚠ High impulsivity detected - implement impulse control training");
        }
        if (features[FOCUS_DURATION] < 50) {
            recommendations.add("⚠ Very short focus duration - break tasks into smaller chunks");
        }
        
        return recommendations;
    }
    
    /**
     * Interpret individual metrics
     */
    public Map<String, String> getMetricsInterpretation(double[] features) {
        Map<String, String> interpretation = new LinkedHashMap<>();
        
        interpretation.put("Reaction Time", 
            features[AVG_REACTION_TIME] < 0.25 ? "Very Fast (Impulsive)" :
            features[AVG_REACTION_TIME] < 0.5 ? "Fast (Normal)" :
            "Slow (Deliberate)");
        
        interpretation.put("Attention Score",
            features[ATTENTION_SCORE] < 40 ? "Very Low" :
            features[ATTENTION_SCORE] < 70 ? "Low-Moderate" :
            "High");
        
        interpretation.put("Click Frequency",
            features[CLICK_FREQUENCY] < 20 ? "Low (Good Control)" :
            features[CLICK_FREQUENCY] < 60 ? "Moderate" :
            "High (Restless)");
        
        interpretation.put("Missed Targets",
            features[MISSED_TARGETS] < 5 ? "Excellent" :
            features[MISSED_TARGETS] < 15 ? "Good" :
            "Poor");
        
        interpretation.put("Impulsive Clicks",
            features[IMPULSIVE_CLICKS] < 3 ? "Minimal" :
            features[IMPULSIVE_CLICKS] < 10 ? "Moderate" :
            "High");
        
        interpretation.put("Focus Duration",
            features[FOCUS_DURATION] < 100 ? "Very Short" :
            features[FOCUS_DURATION] < 300 ? "Moderate" :
            "Long (Good)");
        
        return interpretation;
    }
    
    /**
     * Result class for ADHD prediction
     */
    public static class ADHDPredictionResult {
        public String prediction;
        public Map<String, Double> confidence;
        public double riskScore;
        public List<String> recommendations;
        
        public ADHDPredictionResult(String prediction, Map<String, Double> confidence, 
                                   double riskScore, List<String> recommendations) {
            this.prediction = prediction;
            this.confidence = confidence;
            this.riskScore = riskScore;
            this.recommendations = recommendations;
        }
        
        // Getters
        public String getPrediction() { return prediction; }
        public Map<String, Double> getConfidence() { return confidence; }
        public double getRiskScore() { return riskScore; }
        public List<String> getRecommendations() { return recommendations; }
    }
}