/* ============================================================
   NEUROPLAY KIDS – Data & API Module
   Calls the Spring Boot backend (port 8080) with demo-mode fallback.

   ACTUAL BACKEND ENDPOINTS:
     POST /api/parents            → create parent { name, email, phone }
     GET  /api/parents            → list all parents
     POST /api/children/{parentId} → create child { name, age, emoji }
     GET  /api/children/parent/{parentId} → list children for parent
     POST /api/results/{childId}  → save game result
     GET  /api/results/{childId}  → list results for child
   ============================================================ */

const MockData = (() => {
  // ---- Configuration ----
  // Spring Boot runs on port 8080; serve this page from the same origin.
  const API_BASE = "";   // Same origin — Spring Boot serves static files too.

  const USE_BACKEND = true;  // Set false to force demo/mock mode only.

  // ---- Mock / Demo Parent Account (fallback) ----
  const parentAccount = {
    id: null,              // Filled in from API on login
    name: "Jane Doe",
    email: "parent@example.com",
    password: "demo123",   // Only used for demo-mode matching
  };

  // ---- Runtime State ----
  let children = [];
  let sessionHistory = {};   // childId → [session, ...]

  // ---- Recommendations by Risk Level ----
  const recommendations = {
    low: {
      title: "Continue Periodic Observation",
      text: "Your child's behavior patterns look typical. Continue observing occasionally and celebrate their strengths! Re-run the game every few weeks to track consistency.",
    },
    medium: {
      title: "Additional Observation Recommended",
      text: "Some behaviors suggest mild inconsistency. Consider re-running the observation in 1-2 weeks and comparing results. You may also discuss patterns with a school counselor.",
    },
    high: {
      title: "Professional Evaluation Recommended",
      text: "The observed behaviors suggest patterns consistent with ADHD symptoms. We recommend scheduling an appointment with a pediatrician or child psychologist for a comprehensive evaluation.",
    },
  };

  // ---- Helper: API fetch ----
  async function apiFetch(path, options = {}) {
    if (!USE_BACKEND) return null;
    try {
      const headers = { "Content-Type": "application/json", ...options.headers };
      const resp = await fetch(`${API_BASE}${path}`, { ...options, headers });
      if (!resp.ok) return null;
      return resp.json();
    } catch (e) {
      console.warn("API fetch failed, falling back to local data:", e);
      return null;
    }
  }

  // ---- API: Parent (Login = find by email, Signup = create) ----

  /**
   * "Login" — searches for an existing parent by email.
   * Backend has no dedicated login endpoint, so we GET all parents and filter.
   * Returns the matching parent object or null.
   */
  async function apiLogin(email, _password) {
    const parents = await apiFetch("/api/parents");
    if (parents && Array.isArray(parents)) {
      const match = parents.find(p => p.email === email);
      if (match) return match;  // { parentId, name, email, phone, children }
    }
    return null;
  }

  /**
   * Signup — creates a new parent record.
   * Returns the created parent object or null.
   */
  async function apiSignup(name, email, _password) {
    const resp = await apiFetch("/api/parents", {
      method: "POST",
      body: JSON.stringify({ name, email, phone: null }),
    });
    return resp || null;  // { parentId, name, email, phone }
  }

  // ---- API: Children ----

  /**
   * Get children for the logged-in parent.
   * parentId must be the numeric ID stored after login/signup.
   */
  async function apiGetChildren(parentId) {
    if (!parentId) return null;
    const resp = await apiFetch(`/api/children/parent/${parentId}`);
    return Array.isArray(resp) ? resp : null;
  }

  /**
   * Add a child under a parent.
   * childData: { name, age, emoji }
   */
  async function apiAddChild(parentId, childData) {
    if (!parentId) return null;
    const resp = await apiFetch(`/api/children/${parentId}`, {
      method: "POST",
      body: JSON.stringify(childData),
    });
    return resp || null;  // { childId, name, age, emoji, parent }
  }

  // ---- API: Game Results ----

  /**
   * Save a game result for a child.
   * resultData must match the GameResult entity fields:
   *   { attentionScore, impulseScore, memoryScore, overallScore, riskLevel,
   *     hits, falseAlarms, misses, avgReactionTime, rtVariability,
   *     pairs, moves, mismatches, durationSeconds }
   */
  async function apiSaveResult(childId, resultData) {
    if (!childId) return null;
    const resp = await apiFetch(`/api/results/${childId}`, {
      method: "POST",
      body: JSON.stringify(resultData),
    });
    return resp || null;
  }

  /**
   * Get all game results for a child.
   */
  async function apiGetResults(childId) {
    if (!childId) return null;
    const resp = await apiFetch(`/api/results/${childId}`);
    return Array.isArray(resp) ? resp : null;
  }

  // ---- Risk Level Calculation (local) ----
  function calculateRiskLevel(metrics) {
    let score = 0;

    if (metrics.attentionScore >= 75) score += 0;
    else if (metrics.attentionScore >= 60) score += 1;
    else score += 2;

    if (metrics.missedTargets <= 5) score += 0;
    else if (metrics.missedTargets <= 10) score += 1;
    else score += 2;

    if (metrics.impulsiveClicks <= 3) score += 0;
    else if (metrics.impulsiveClicks <= 6) score += 1;
    else score += 2;

    if (metrics.focusDuration >= 40) score += 0;
    else if (metrics.focusDuration >= 25) score += 1;
    else score += 2;

    if (metrics.reactionTime <= 0.45) score += 0;
    else if (metrics.reactionTime <= 0.6) score += 1;
    else score += 2;

    if (score <= 3) return "low";
    if (score <= 6) return "medium";
    return "high";
  }

  // ---- Generate Observations from Metrics ----
  function generateObservations(metrics) {
    const obs = [];

    if (metrics.reactionTime > 0.55) {
      obs.push({ icon: "⏱", text: "Reaction time is slower than average. This may indicate attention difficulty." });
    } else if (metrics.reactionTime <= 0.4) {
      obs.push({ icon: "⚡", text: "Good reaction speed! Your child responds quickly to stimuli." });
    } else {
      obs.push({ icon: "👍", text: "Reaction time is within an acceptable range." });
    }

    if (metrics.attentionScore >= 75) {
      obs.push({ icon: "👁", text: "Strong attention score – your child stays engaged well during tasks." });
    } else if (metrics.attentionScore < 60) {
      obs.push({ icon: "👁", text: "Lower attention score – your child may benefit from shorter, more focused activities." });
    } else {
      obs.push({ icon: "👁", text: "Attention score is moderate. Continued observation recommended." });
    }

    if (metrics.impulsiveClicks > 5) {
      obs.push({ icon: "⚠", text: "Higher than average impulsive clicks. This may suggest difficulty with response inhibition." });
    } else if (metrics.impulsiveClicks <= 2) {
      obs.push({ icon: "✅", text: "Very few impulsive clicks – good response inhibition observed." });
    } else {
      obs.push({ icon: "ℹ", text: "Impulsive clicks are within a moderate range." });
    }

    if (metrics.missedTargets > 10) {
      obs.push({ icon: "🔍", text: "Many targets were missed. This may suggest visual tracking or attention challenges." });
    } else if (metrics.missedTargets <= 4) {
      obs.push({ icon: "🎯", text: "Excellent target tracking – very few targets were missed." });
    } else {
      obs.push({ icon: "📊", text: "Some targets were missed. This is within a normal range." });
    }

    if (metrics.focusDuration < 25) {
      obs.push({ icon: "⏳", text: "Short focus duration observed. Your child may have difficulty sustaining attention on a single task." });
    } else if (metrics.focusDuration >= 40) {
      obs.push({ icon: "🏆", text: "Strong focus duration – your child maintained engagement well throughout the game." });
    } else {
      obs.push({ icon: "📈", text: "Focus duration is moderate. Room for improvement with practice." });
    }

    return obs;
  }

  // ---- Public API ----
  return {
    get parentAccount() { return { ...parentAccount }; },
    get children() { return children; },
    set children(c) { children = c; },
    getSessionHistory(childId) { return sessionHistory[childId] || []; },
    get recommendations() { return { ...recommendations }; },
    calculateRiskLevel,
    generateObservations,

    // API methods (aligned with actual Spring Boot endpoints)
    apiLogin,
    apiSignup,
    apiGetChildren,
    apiAddChild,
    apiSaveResult,
    apiGetResults,

    // Mutators for local/demo fallback
    addChild(child) { children.push(child); },
    addSession(childId, session) {
      if (!sessionHistory[childId]) sessionHistory[childId] = [];
      sessionHistory[childId].push(session);
    },
    setSessionHistory(childId, sessions) {
      sessionHistory[childId] = sessions;
    },
  };
})();
