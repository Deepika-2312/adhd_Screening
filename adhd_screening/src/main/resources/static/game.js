/* ============================================================
   NEUROPLAY KIDS – Game Logic Module
   Implements the target-clicking mini-game.
   ============================================================ */

const GameModule = (() => {
  // ---- DOM References ----
  let gameArea, gameOverlay, gameOverOverlay;
  let gsTimer, gsHits, gsMissed, gsWrong, gsRT;
  let gamePlayerName;
  let gameStartBtn, goResultsBtn, playAgainBtn;

  // ---- Game State ----
  let state = {
    isRunning: false,
    timeLeft: 60,
    hits: 0,
    missed: 0,
    wrong: 0,
    totalTargetsSpawned: 0,
    totalGoodTargets: 0,
    reactionTimes: [],
    lastSpawnTime: 0,
    targetElements: [],
    timerInterval: null,
    spawnInterval: null,
    selectedChild: null,
    sessionId: null,        // Backend session ID
    gameEvents: [],          // Events to batch-send to backend
  };

  // NOTE: children are read from MockData.children (populated by DashboardModule)

  // ---- Settings ----
  const GAME_DURATION = 60;       // seconds
  const SPAWN_RATE = 900;         // ms between spawns
  const TARGET_LIFETIME = 2200;   // ms a target stays visible
  const DISTRACTOR_CHANCE = 0.25; // 25% of targets are distractors
  const TARGET_SIZES = [44, 52, 60]; // px diameter options

  // ---- Initialize ----
  function init() {
    gameArea = document.getElementById("gameArea");
    gameOverlay = document.getElementById("gameOverlay");
    gameOverOverlay = document.getElementById("gameOverOverlay");
    gsTimer = document.getElementById("gsTimer");
    gsHits = document.getElementById("gsHits");
    gsMissed = document.getElementById("gsMissed");
    gsWrong = document.getElementById("gsWrong");
    gsRT = document.getElementById("gsRT");
    gamePlayerName = document.getElementById("gamePlayerName");
    gameStartBtn = document.getElementById("gameStartBtn");
    goResultsBtn = document.getElementById("goResultsBtn");
    playAgainBtn = document.getElementById("playAgainBtn");

    gameStartBtn.addEventListener("click", startGame);
    goResultsBtn.addEventListener("click", () => {
      hideGameOver();
      DashboardModule.showResults();
    });
    playAgainBtn.addEventListener("click", () => {
      hideGameOver();
      resetGame();
      showStartOverlay();
    });

    // Click handler for game area (missed clicks on empty area)
    gameArea.addEventListener("click", (e) => {
      if (!state.isRunning) return;
      if (e.target === gameArea) {
        // Clicked empty area – no penalty, just visual feedback
        showClickRipple(e.clientX, e.clientY);
      }
    });
  }

  // ---- Show / Hide Overlays ----
  function showStartOverlay() {
    gameOverlay.classList.remove("page-hidden");
    gameOverlay.style.display = "flex";
  }

  function hideStartOverlay() {
    gameOverlay.classList.add("page-hidden");
    gameOverlay.style.display = "none";
  }

  function showGameOver() {
    gameOverOverlay.classList.remove("page-hidden");
    gameOverOverlay.style.display = "flex";
    renderGameSummary();
  }

  function hideGameOver() {
    gameOverOverlay.classList.add("page-hidden");
    gameOverOverlay.style.display = "none";
  }

  // ---- Start Game ----
  async function startGame() {
    // Find selected child from MockData.children (populated by DashboardModule)
    const allChildren = MockData.children;
    if (!state.selectedChild && allChildren.length > 0) {
      state.selectedChild = allChildren[0];
    }

    if (!state.selectedChild) {
      console.warn("No child selected for game");
      AppModule.showModal("No Child Selected", "<p>Please select a child profile before starting a game.</p>");
      return;
    }

    gamePlayerName.textContent = state.selectedChild.name;

    resetGame();
    hideStartOverlay();
    state.isRunning = true;

    // Start timer
    state.timerInterval = setInterval(() => {
      state.timeLeft--;
      gsTimer.textContent = state.timeLeft;
      if (state.timeLeft <= 0) {
        endGame();
      }
    }, 1000);

    // Start spawning targets
    spawnTarget(); // immediate first
    state.spawnInterval = setInterval(spawnTarget, SPAWN_RATE);
  }

  // ---- Reset Game ----
  function resetGame() {
    clearInterval(state.timerInterval);
    clearInterval(state.spawnInterval);
    state.targetElements.forEach(el => el.remove());
    state.targetElements = [];

    state.isRunning = false;
    state.timeLeft = GAME_DURATION;
    state.hits = 0;
    state.missed = 0;
    state.wrong = 0;
    state.totalTargetsSpawned = 0;
    state.totalGoodTargets = 0;
    state.reactionTimes = [];
    state.lastSpawnTime = 0;
    state.targetElements = [];
    state.timerInterval = null;
    state.spawnInterval = null;
    // Preserve selectedChild and lastMetrics across resets
    // (do not nullify state.selectedChild here)

    gsTimer.textContent = GAME_DURATION;
    gsHits.textContent = "0";
    gsMissed.textContent = "0";
    gsWrong.textContent = "0";
    gsRT.textContent = "--";

    // Clear game area
    gameArea.querySelectorAll(".game-target").forEach(t => t.remove());
  }

  // ---- Spawn a Target ----
  function spawnTarget() {
    if (!state.isRunning) return;

    const isDistractor = Math.random() < DISTRACTOR_CHANCE;
    const size = TARGET_SIZES[Math.floor(Math.random() * TARGET_SIZES.length)];
    const areaRect = gameArea.getBoundingClientRect();

    // Random position within game area
    const maxX = areaRect.width - size;
    const maxY = areaRect.height - size;
    const x = Math.floor(Math.random() * maxX);
    const y = Math.floor(Math.random() * maxY);

    const target = document.createElement("div");
    target.className = `game-target ${isDistractor ? "distractor" : "good"}`;
    target.style.width = size + "px";
    target.style.height = size + "px";
    target.style.left = x + "px";
    target.style.top = y + "px";
    target.dataset.targetId = "t" + state.totalTargetsSpawned;

    const spawnTime = performance.now();

    if (isDistractor) {
      state.totalTargetsSpawned++;
      target.innerHTML = "&#10007;";
    } else {
      state.totalTargetsSpawned++;
      state.totalGoodTargets++;
      target.innerHTML = "&#9679;";
    }

    // Click handler
    target.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!state.isRunning) return;

      const now = performance.now();

      if (isDistractor) {
        // Wrong click on distractor
        state.wrong++;
        gsWrong.textContent = state.wrong;

        // Record event for backend
        if (state.sessionId) {
          state.gameEvents.push({
            event_type: "wrong_click",
            timestamp_ms: Math.floor(now),
            x_position: parseFloat(e.clientX),
            y_position: parseFloat(e.clientY),
            was_correct: false,
          });
        }

        target.classList.add("hit");
        setTimeout(() => target.remove(), 300);
      } else {
        // Good hit!
        const reactionTime = (now - spawnTime) / 1000;
        state.reactionTimes.push(reactionTime);
        state.hits++;
        gsHits.textContent = state.hits;

        const avg = state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length;
        gsRT.textContent = avg.toFixed(2) + "s";

        // Record event for backend
        if (state.sessionId) {
          state.gameEvents.push({
            event_type: "target_hit",
            timestamp_ms: Math.floor(now),
            target_id: target.dataset.targetId || "t" + state.totalTargetsSpawned,
            x_position: parseFloat(target.style.left),
            y_position: parseFloat(target.style.top),
            reaction_time_ms: Math.round(reactionTime * 1000),
            was_correct: true,
          });
        }

        target.classList.add("hit");
        setTimeout(() => target.remove(), 300);
      }

      // Remove from tracking
      state.targetElements = state.targetElements.filter(t => t !== target);
    });

    gameArea.appendChild(target);
    state.targetElements.push(target);

    // Auto-remove after lifetime (counts as missed if good target)
    setTimeout(() => {
      if (target.parentNode && state.isRunning) {
        if (!isDistractor) {
          state.missed++;
          gsMissed.textContent = state.missed;
        }
        target.classList.add("popOut");
        setTimeout(() => {
          if (target.parentNode) target.remove();
          state.targetElements = state.targetElements.filter(t => t !== target);
        }, 200);
      }
    }, TARGET_LIFETIME);
  }

  // ---- End Game ----
  async function endGame() {
    state.isRunning = false;
    clearInterval(state.timerInterval);
    clearInterval(state.spawnInterval);

    // Compute metrics before rendering summary
    const avgRT = state.reactionTimes.length > 0
      ? state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length
      : 0;
    const attentionScore = state.totalGoodTargets > 0
      ? Math.round((state.hits / state.totalGoodTargets) * 100)
      : 0;
    const durationSeconds = GAME_DURATION - state.timeLeft;
    const metrics = {
      reactionTime: parseFloat(avgRT.toFixed(2)),
      attentionScore,
      clickFrequency: state.hits + state.wrong,
      missedTargets: state.missed,
      impulsiveClicks: state.wrong,
      focusDuration: durationSeconds,
    };
    metrics.riskLevel = MockData.calculateRiskLevel(metrics);

    // Save to backend (POST /api/results/{childId})
    const apiChildId = state.selectedChild?.apiId;
    if (apiChildId) {
      await MockData.apiSaveResult(apiChildId, {
        attentionScore: metrics.attentionScore,
        impulseScore: Math.max(0, 100 - metrics.impulsiveClicks * 10),
        memoryScore: 0,
        overallScore: Math.round((metrics.attentionScore + Math.max(0, 100 - metrics.impulsiveClicks * 10)) / 2),
        riskLevel: metrics.riskLevel,
        hits: state.hits,
        falseAlarms: state.wrong,
        misses: state.missed,
        avgReactionTime: Math.round(avgRT * 1000),   // stored as ms
        rtVariability: 0,
        pairs: 0,
        moves: 0,
        mismatches: 0,
        durationSeconds: parseFloat(durationSeconds.toFixed(1)),
      });
    }

    // Clean up remaining targets
    setTimeout(() => {
      state.targetElements.forEach(t => t.remove());
      state.targetElements = [];
      showGameOver();
    }, 500);
  }

  // ---- Render Game Summary ----
  function renderGameSummary() {
    // Re-compute from current state (endGame already saved to backend)
    const avgRT = state.reactionTimes.length > 0
      ? state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length
      : 0;
    const attentionScore = state.totalGoodTargets > 0
      ? Math.round((state.hits / state.totalGoodTargets) * 100)
      : 0;
    const focusDuration = GAME_DURATION - state.timeLeft;

    const metrics = {
      reactionTime: parseFloat(avgRT.toFixed(2)),
      attentionScore,
      clickFrequency: state.hits + state.wrong,
      missedTargets: state.missed,
      impulsiveClicks: state.wrong,
      focusDuration,
    };
    metrics.riskLevel = MockData.calculateRiskLevel(metrics);

    const summary = document.getElementById("gameSummary");
    summary.innerHTML = `
      <div class="game-summary-item">
        <span class="gsi-label">Hits</span>
        <span class="gsi-value">${state.hits}</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Missed</span>
        <span class="gsi-value">${state.missed}</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Wrong Clicks</span>
        <span class="gsi-value">${state.wrong}</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Avg Reaction</span>
        <span class="gsi-value">${avgRT.toFixed(2)}s</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Attention</span>
        <span class="gsi-value">${attentionScore}%</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Risk Level</span>
        <span class="gsi-value">${metrics.riskLevel.toUpperCase()}</span>
      </div>
    `;

    // Store metrics for the results page
    state.lastMetrics = {
      ...metrics,
      date: new Date().toISOString().split("T")[0],
      id: "session-" + Date.now(),
      childId: state.selectedChild?.id || "child-001",
    };

    // Also cache in local session history for immediate dashboard display
    MockData.addSession(state.lastMetrics.childId, state.lastMetrics);
  }

  // ---- Click Ripple Effect ----
  function showClickRipple(clientX, clientY) {
    const areaRect = gameArea.getBoundingClientRect();
    const x = clientX - areaRect.left;
    const y = clientY - areaRect.top;

    const ripple = document.createElement("div");
    ripple.style.cssText = `
      position: absolute;
      left: ${x - 15}px;
      top: ${y - 15}px;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 2px solid rgba(99, 102, 241, 0.3);
      pointer-events: none;
      animation: rippleAnim 0.6s ease forwards;
    `;
    gameArea.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  }

  // ---- Inject ripple animation CSS ----
  function injectRippleStyle() {
    const style = document.createElement("style");
    style.textContent = `
      @keyframes rippleAnim {
        0% { transform: scale(1); opacity: 1; }
        100% { transform: scale(3); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  // ---- Get Last Metrics ----
  function getLastMetrics() {
    return state.lastMetrics || null;
  }

  // ---- Select Child for Game ----
  function setSelectedChild(childId) {
    // MockData.children is populated by DashboardModule.reloadChildren()
    const child = MockData.children.find(c => c.id === childId);
    if (child) {
      state.selectedChild = child;
    } else {
      console.warn("setSelectedChild: child not found in MockData.children for id:", childId);
    }
  }

  // ---- Public API ----
  return {
    init,
    startGame,
    resetGame,
    getLastMetrics,
    setSelectedChild,
    showStartOverlay,
    hideStartOverlay,
    showGameOver,
    hideGameOver,
  };
})();

// Inject extra CSS on load
document.addEventListener("DOMContentLoaded", () => {
  const style = document.createElement("style");
  style.textContent = `
    @keyframes popOut {
      0% { transform: scale(1); opacity: 1; }
      100% { transform: scale(0); opacity: 0; }
    }
    @keyframes rippleAnim {
      0% { transform: scale(1); opacity: 1; }
      100% { transform: scale(3); opacity: 0; }
    }
    .popOut {
      animation: popOut 0.2s ease forwards;
    }
  `;
  document.head.appendChild(style);
});
