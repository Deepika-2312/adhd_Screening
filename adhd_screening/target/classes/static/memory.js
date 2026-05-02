/* ============================================================
   NEUROPLAY KIDS – Memory Flip Game Module
   A card-matching game that tracks working memory, impulsivity,
   and sustained attention as ADHD behavioral markers.
   ============================================================ */

const MemoryModule = (() => {

  // ---- Card Emoji Set (8 pairs = 16 cards) ----
  const EMOJI_SET = ['🐶','🐱','🦊','🐻','🐼','🦁','🐸','🦋'];

  // ---- DOM References ----
  let memoryGrid, memTimerEl, memPairsEl, memMovesEl, memMismatchesEl;
  let memStartOverlay, memOverOverlay, memSummaryEl;
  let memStartBtn, memPlayAgainBtn, memGoResultsBtn;
  let memPlayerName;

  // ---- Game State ----
  let state = {
    isRunning:     false,
    cards:         [],        // [{ id, emoji, el }]
    flipped:       [],        // Up to 2 flipped (unmatched) cards
    matched:       0,         // Pairs found
    moves:         0,         // Total flip-pairs attempted
    mismatches:    0,         // Wrong pairs
    seconds:       0,         // Elapsed seconds
    timerInterval: null,
    lockBoard:     false,     // Prevent clicks during flip-back animation
    selectedChild: null,
    lastMetrics:   null,
  };

  const TOTAL_PAIRS = EMOJI_SET.length;  // 8

  // ---- Initialize ----
  function init() {
    memoryGrid       = document.getElementById('memoryGrid');
    memTimerEl       = document.getElementById('memTimer');
    memPairsEl       = document.getElementById('memPairs');
    memMovesEl       = document.getElementById('memMoves');
    memMismatchesEl  = document.getElementById('memMismatches');
    memStartOverlay  = document.getElementById('memStartOverlay');
    memOverOverlay   = document.getElementById('memOverOverlay');
    memSummaryEl     = document.getElementById('memSummary');
    memStartBtn      = document.getElementById('memStartBtn');
    memPlayAgainBtn  = document.getElementById('memPlayAgainBtn');
    memGoResultsBtn  = document.getElementById('memGoResultsBtn');
    memPlayerName    = document.getElementById('memPlayerName');

    if (memStartBtn)     memStartBtn.addEventListener('click', startGame);
    if (memPlayAgainBtn) memPlayAgainBtn.addEventListener('click', () => {
      hideGameOver();
      resetGame();
      showStartOverlay();
    });
    if (memGoResultsBtn) memGoResultsBtn.addEventListener('click', () => {
      hideGameOver();
      DashboardModule.showResults();
    });
  }

  // ---- Show / Hide Overlays ----
  function showStartOverlay() {
    if (!memStartOverlay) return;
    memStartOverlay.classList.remove('page-hidden');
    memStartOverlay.style.display = 'flex';
  }

  function hideStartOverlay() {
    if (!memStartOverlay) return;
    memStartOverlay.classList.add('page-hidden');
    memStartOverlay.style.display = 'none';
  }

  function showGameOver() {
    renderSummary();
    if (!memOverOverlay) return;
    memOverOverlay.classList.remove('page-hidden');
    memOverOverlay.style.display = 'flex';
  }

  function hideGameOver() {
    if (!memOverOverlay) return;
    memOverOverlay.classList.add('page-hidden');
    memOverOverlay.style.display = 'none';
  }

  // ---- Start Game ----
  function startGame() {
    // Resolve selected child
    if (!state.selectedChild) {
      const children = MockData.children;
      if (children.length > 0) state.selectedChild = children[0];
    }

    if (state.selectedChild && memPlayerName) {
      memPlayerName.textContent = state.selectedChild.name;
    }

    hideStartOverlay();
    resetGame();
    buildGrid();

    state.isRunning = true;

    // Start timer
    state.timerInterval = setInterval(() => {
      state.seconds++;
      updateTimerDisplay();
    }, 1000);
  }

  // ---- Reset Game ----
  function resetGame() {
    clearInterval(state.timerInterval);

    state.isRunning    = false;
    state.cards        = [];
    state.flipped      = [];
    state.matched      = 0;
    state.moves        = 0;
    state.mismatches   = 0;
    state.seconds      = 0;
    state.lockBoard    = false;
    state.timerInterval = null;

    if (memTimerEl)      memTimerEl.textContent     = '0:00';
    if (memPairsEl)      memPairsEl.textContent      = `0/${TOTAL_PAIRS}`;
    if (memMovesEl)      memMovesEl.textContent      = '0';
    if (memMismatchesEl) memMismatchesEl.textContent = '0';

    if (memoryGrid) memoryGrid.innerHTML = '';
  }

  // ---- Build Card Grid ----
  function buildGrid() {
    // Duplicate and shuffle emoji set
    const deck = shuffle([...EMOJI_SET, ...EMOJI_SET]);

    deck.forEach((emoji, idx) => {
      const card = {
        id:    idx,
        emoji: emoji,
        el:    null,
      };

      const el = document.createElement('div');
      el.className = 'mem-card';
      el.setAttribute('aria-label', 'Memory card');
      el.innerHTML = `
        <div class="mem-card-inner">
          <div class="mem-card-front">
            <span class="mem-card-logo">⚡</span>
          </div>
          <div class="mem-card-back">
            <span class="mem-card-emoji">${emoji}</span>
          </div>
        </div>
      `;

      el.addEventListener('click', () => handleCardClick(card));
      card.el = el;
      state.cards.push(card);
      memoryGrid.appendChild(el);
    });
  }

  // ---- Handle Card Click ----
  function handleCardClick(card) {
    if (!state.isRunning)  return;
    if (state.lockBoard)   return;
    if (card.el.classList.contains('matched'))  return;
    if (card.el.classList.contains('flipped'))  return;
    if (state.flipped.length === 2)             return;

    // Flip the card face-up
    card.el.classList.add('flipped');
    state.flipped.push(card);

    if (state.flipped.length === 2) {
      state.moves++;
      if (memMovesEl) memMovesEl.textContent = state.moves;
      checkMatch();
    }
  }

  // ---- Check for Match ----
  function checkMatch() {
    const [a, b] = state.flipped;
    const isMatch = a.emoji === b.emoji;

    if (isMatch) {
      // Mark as matched with a celebration flash
      setTimeout(() => {
        a.el.classList.add('matched');
        b.el.classList.add('matched');
        state.flipped = [];
        state.matched++;
        if (memPairsEl) memPairsEl.textContent = `${state.matched}/${TOTAL_PAIRS}`;

        if (state.matched === TOTAL_PAIRS) {
          endGame();
        }
      }, 400);
    } else {
      // Mismatch – flip back after a short delay
      state.mismatches++;
      if (memMismatchesEl) memMismatchesEl.textContent = state.mismatches;

      state.lockBoard = true;
      a.el.classList.add('mismatch');
      b.el.classList.add('mismatch');

      setTimeout(() => {
        a.el.classList.remove('flipped', 'mismatch');
        b.el.classList.remove('flipped', 'mismatch');
        state.flipped  = [];
        state.lockBoard = false;
      }, 900);
    }
  }

  // ---- End Game ----
  async function endGame() {
    state.isRunning = false;
    clearInterval(state.timerInterval);

    // Calculate metrics
    const metrics = computeMetrics();
    state.lastMetrics = metrics;

    // Save to backend
    const apiChildId = state.selectedChild?.apiId;
    if (apiChildId) {
      await MockData.apiSaveResult(apiChildId, {
        attentionScore: 0,
        impulseScore:   Math.max(0, 100 - state.mismatches * 8),
        memoryScore:    metrics.memoryScore,
        overallScore:   metrics.memoryScore,
        riskLevel:      metrics.riskLevel,
        hits:           state.matched,
        falseAlarms:    state.mismatches,
        misses:         0,
        avgReactionTime: 0,
        rtVariability:  0,
        pairs:          state.matched,
        moves:          state.moves,
        mismatches:     state.mismatches,
        durationSeconds: parseFloat(state.seconds.toFixed(1)),
      });
    }

    // Cache locally
    if (state.selectedChild) {
      MockData.addSession(state.selectedChild.id, {
        ...metrics,
        id:       'mem-session-' + Date.now(),
        date:     new Date().toISOString().split('T')[0],
        childId:  state.selectedChild.id,
        gameType: 'memory',
      });
    }

    setTimeout(showGameOver, 300);
  }

  // ---- Compute Metrics ----
  function computeMetrics() {
    // Memory Score: start at 100, deduct per mismatch and time
    const mismatchPenalty = Math.min(state.mismatches * 6, 60);
    const optimalMoves    = TOTAL_PAIRS;  // perfect = 8 moves (pure memory)
    const extraMoves      = Math.max(0, state.moves - optimalMoves);
    const movePenalty     = Math.min(extraMoves * 2, 20);
    const memoryScore     = Math.max(0, 100 - mismatchPenalty - movePenalty);

    // Risk level
    let riskLevel;
    if (memoryScore >= 70 && state.seconds <= 120) riskLevel = 'low';
    else if (memoryScore >= 45 || state.seconds <= 200) riskLevel = 'medium';
    else riskLevel = 'high';

    // Mismatch rate (impulsivity proxy)
    const mismatchRate = state.moves > 0
      ? Math.round((state.mismatches / state.moves) * 100)
      : 0;

    return {
      memoryScore,
      riskLevel,
      pairs:         state.matched,
      moves:         state.moves,
      mismatches:    state.mismatches,
      mismatchRate,
      timeSeconds:   state.seconds,
      // Compat fields for DashboardModule.showResults
      reactionTime:   0,
      attentionScore: memoryScore,
      clickFrequency: state.moves,
      missedTargets:  0,
      impulsiveClicks: state.mismatches,
      focusDuration:   state.seconds,
    };
  }

  // ---- Render Game Over Summary ----
  function renderSummary() {
    if (!memSummaryEl) return;
    const m = computeMetrics();

    memSummaryEl.innerHTML = `
      <div class="game-summary-item">
        <span class="gsi-label">Pairs Found</span>
        <span class="gsi-value">${state.matched}/${TOTAL_PAIRS}</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Total Moves</span>
        <span class="gsi-value">${state.moves}</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Mismatches</span>
        <span class="gsi-value">${state.mismatches}</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Time</span>
        <span class="gsi-value">${formatTime(state.seconds)}</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Memory Score</span>
        <span class="gsi-value">${m.memoryScore}%</span>
      </div>
      <div class="game-summary-item">
        <span class="gsi-label">Risk Level</span>
        <span class="gsi-value risk-badge ${m.riskLevel}">${m.riskLevel.toUpperCase()}</span>
      </div>
    `;
  }

  // ---- Helpers ----
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  }

  function updateTimerDisplay() {
    if (memTimerEl) memTimerEl.textContent = formatTime(state.seconds);
  }

  // ---- Public API ----
  function setSelectedChild(childId) {
    const child = MockData.children.find(c => c.id === childId);
    if (child) state.selectedChild = child;
  }

  function getLastMetrics() {
    return state.lastMetrics || null;
  }

  return {
    init,
    startGame,
    resetGame,
    setSelectedChild,
    showStartOverlay,
    hideStartOverlay,
    getLastMetrics,
  };
})();
