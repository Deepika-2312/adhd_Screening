package com.example.example_1.controller;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.example_1.model.Child;
import com.example.example_1.model.GameResult;
import com.example.example_1.repository.ChildRepository;
import com.example.example_1.repository.GameResultRepository;
import com.example.example_1.serivce.ADHDPredictionService;
import com.example.example_1.serivce.ADHDPredictionService.ADHDPredictionResult;

@RestController
@RequestMapping("/api/results")
@CrossOrigin
public class ResultController {

    private final GameResultRepository resultRepo;
    private final ChildRepository childRepo;
    private final ADHDPredictionService predictionService;

    public ResultController(GameResultRepository resultRepo, ChildRepository childRepo, 
                          ADHDPredictionService predictionService) {
        this.resultRepo = resultRepo;
        this.childRepo = childRepo;
        this.predictionService = predictionService;
    }

    /**
     * Save game result and predict ADHD level
     */
    @PostMapping("/{childId}")
    public Map<String, Object> saveResultWithPrediction(@PathVariable Long childId, 
                                                         @RequestBody GameResult result) {
        Child child = childRepo.findById(childId).orElseThrow();
        result.setChild(child);
        
        // Save the result
        GameResult savedResult = resultRepo.save(result);
        
        // Get prediction from ML model
        ADHDPredictionResult prediction = predictionService.predictADHDLevel(
            result.getAvgReactionTime() / 1000.0,  // Convert to seconds
            result.getAttentionScore(),
            result.getFalseAlarms(),  // Using false alarms as click frequency proxy
            result.getMisses(),       // Missed targets
            (int) (result.getFalseAlarms() * 0.2), // Estimate impulsive clicks
            result.getDurationSeconds()
        );
        
        // Update result with prediction
        savedResult.setRiskLevel(prediction.getPrediction());
        resultRepo.save(savedResult);
        
        // Prepare response
        Map<String, Object> response = new HashMap<>();
        response.put("result", savedResult);
        response.put("prediction", prediction.getPrediction());
        response.put("riskScore", prediction.getRiskScore());
        response.put("confidence", prediction.getConfidence());
        response.put("recommendations", prediction.getRecommendations());
        
        return response;
    }

    /**
     * Get results for a child
     */
    @GetMapping("/{childId}")
    public List<GameResult> getResults(@PathVariable Long childId) {
        return resultRepo.findByChildChildId(childId);
    }

    /**
     * Get ADHD prediction for a specific result
     */
    @GetMapping("/predict/{resultId}")
    public Map<String, Object> predictFromResult(@PathVariable Long resultId) {
        GameResult result = resultRepo.findById(resultId)
            .orElseThrow(() -> new RuntimeException("Result not found"));
        
        ADHDPredictionResult prediction = predictionService.predictADHDLevel(
            result.getAvgReactionTime() / 1000.0,
            result.getAttentionScore(),
            result.getFalseAlarms(),
            result.getMisses(),
            (int) (result.getFalseAlarms() * 0.2),
            result.getDurationSeconds()
        );
        
        Map<String, Object> response = new HashMap<>();
        response.put("resultId", resultId);
        response.put("prediction", prediction.getPrediction());
        response.put("riskScore", prediction.getRiskScore());
        response.put("confidence", prediction.getConfidence());
        response.put("recommendations", prediction.getRecommendations());
        
        return response;
    }

    /**
     * Get child's ADHD level trend and statistics
     */
    @GetMapping("/trend/{childId}")
    public Map<String, Object> getADHDTrend(@PathVariable Long childId) {
        List<GameResult> results = resultRepo.findByChildChildId(childId);
        
        if (results.isEmpty()) {
            throw new RuntimeException("No results found for child");
        }
        
        // Calculate trends
        List<String> predictions = new ArrayList<>();
        List<Double> riskScores = new ArrayList<>();
        
        for (GameResult result : results) {
            ADHDPredictionResult prediction = predictionService.predictADHDLevel(
                result.getAvgReactionTime() / 1000.0,
                result.getAttentionScore(),
                result.getFalseAlarms(),
                result.getMisses(),
                (int) (result.getFalseAlarms() * 0.2),
                result.getDurationSeconds()
            );
            
            predictions.add(prediction.getPrediction());
            riskScores.add(prediction.getRiskScore());
        }
        
        double avgRiskScore = riskScores.stream().mapToDouble(d -> d).average().orElse(0);
        String trend = getTrend(riskScores);
        
        Map<String, Object> response = new HashMap<>();
        response.put("childId", childId);
        response.put("totalTests", results.size());
        response.put("predictions", predictions);
        response.put("riskScores", riskScores);
        response.put("averageRiskScore", avgRiskScore);
        response.put("trend", trend);
        response.put("latestPrediction", predictions.get(predictions.size() - 1));
        
        return response;
    }

    /**
     * Determine trend direction
     */
    private String getTrend(List<Double> scores) {
        if (scores.size() < 2) return "Insufficient data";
        
        double recent = scores.get(scores.size() - 1);
        double previous = scores.get(scores.size() - 2);
        double diff = recent - previous;
        
        if (diff > 5) return "Worsening";
        if (diff < -5) return "Improving";
        return "Stable";
    }

    /**
     * Get detailed metrics interpretation
     */
    @PostMapping("/analyze")
    public Map<String, Object> analyzeMetrics(@RequestBody GameResult result) {
        double[] features = {
            result.getAvgReactionTime() / 1000.0,
            result.getAttentionScore(),
            result.getFalseAlarms(),
            result.getMisses(),
            (int) (result.getFalseAlarms() * 0.2),
            result.getDurationSeconds()
        };
        
        ADHDPredictionResult prediction = predictionService.predictADHDLevel(
            features[0], (int)features[1], (int)features[2], (int)features[3], 
            (int)features[4], features[5]
        );
        
        Map<String, String> metricsInterpretation = predictionService.getMetricsInterpretation(features);
        
        Map<String, Object> response = new HashMap<>();
        response.put("prediction", prediction.getPrediction());
        response.put("riskScore", prediction.getRiskScore());
        response.put("confidence", prediction.getConfidence());
        response.put("metricsInterpretation", metricsInterpretation);
        response.put("recommendations", prediction.getRecommendations());
        
        return response;
    }
}