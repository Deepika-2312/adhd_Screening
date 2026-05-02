/* ============================================================
   NEUROPLAY KIDS – Dashboard Logic Module
   Renders stats, charts, session history, and results.
   ============================================================ */

const DashboardModule = (() => {
  // ---- State ----
  let selectedChildId = null;
  let children = [];   // Loaded from API or mock data

  // ---- Initialize ----
  function init() {
    document.getElementById("startGameBtn")?.addEventListener("click", handleStartGame);
    document.getElementById("startMemoryBtn")?.addEventListener("click", handleStartMemory);
    document.getElementById("addNewChildBtn")?.addEventListener("click", () => {
      // Show child selector again (clear selection)
      selectedChildId = null;
      document.getElementById("activeChildBanner").style.display = "none";
      document.getElementById("childSelectorCard").style.display = "block";
    });
    document.getElementById("changeChildBtn")?.addEventListener("click", () => {
      document.getElementById("activeChildBanner").style.display = "none";
      document.getElementById("childSelectorCard").style.display = "block";
    });

    // Add child form
    document.getElementById("addChildForm")?.addEventListener("submit", handleAddChild);

    // Draw chart on load
    drawProgressChart();
  }

  // ---- Load Children from API ----
  async function loadChildrenFromAPI(parentId) {
    if (!parentId) {
      // No parentId (demo mode) — keep whatever local children already exist
      // so that children added via the form are not wiped on navigate.
      children = MockData.children.length > 0 ? [...MockData.children] : children;
      return;
    }

    const apiChildren = await MockData.apiGetChildren(parentId);
    if (apiChildren && apiChildren.length > 0) {
      // Map Spring Boot Child entity → frontend format
      children = apiChildren.map(c => ({
        id: "child-" + c.childId,
        name: c.name,
        age: c.age,
        gender: c.emoji || "",       // Using emoji field as gender/avatar hint
        notes: "",
        avatar: c.name.charAt(0).toUpperCase(),
        apiId: c.childId,            // Numeric PK used for API calls
      }));
      MockData.children = children;
    } else {
      children = [];
      MockData.children = [];
    }
  }

  // ---- Reload Children (public, called on navigation) ----
  async function reloadChildren(parentId) {
    selectedChildId = null;
    document.getElementById("activeChildBanner").style.display = "none";
    document.getElementById("childSelectorCard").style.display = "block";
    await loadChildrenFromAPI(parentId);
    renderChildProfiles();
    return true;
  }

  // ---- Render Child Profiles ----
  function renderChildProfiles() {
    const container = document.getElementById("childProfilesRow");
    container.innerHTML = "";

    if (children.length === 0) {
      container.innerHTML = '<p style="color:var(--color-gray-400); font-size:var(--font-size-sm);">No child profiles yet. Add one to get started!</p>';
      return;
    }

    children.forEach(child => {
      const card = document.createElement("div");
      card.className = `child-profile-card${child.id === selectedChildId ? " active" : ""}`;
      card.innerHTML = `
        <div class="child-avatar">${child.avatar}</div>
        <div class="child-info">
          <h4>${child.name}</h4>
          <span>Age ${child.age}${child.gender ? " · " + child.gender : ""}</span>
        </div>
      `;
      card.addEventListener("click", () => selectChild(child.id));
      container.appendChild(card);
    });
  }

  // ---- Select Child ----
  async function selectChild(childId) {
    selectedChildId = childId;
    const kid = children.find(c => c.id === childId);
    if (!kid) return;

    renderChildProfiles();

    // Show active child banner
    document.getElementById("activeChildName").textContent = kid.name;
    document.getElementById("activeChildAge").textContent = kid.age;
    document.getElementById("activeChildBanner").style.display = "flex";

    // Hide child selector
    document.getElementById("childSelectorCard").style.display = "none";

    // Load game results from API
    const apiId = kid.apiId;
    if (apiId) {
      const apiResults = await MockData.apiGetResults(apiId);
      if (apiResults && apiResults.length > 0) {
        // Map Spring Boot GameResult entity → frontend session format
        const mappedSessions = apiResults.map(r => ({
          id: "result-" + r.resultId,
          date: new Date().toISOString().split("T")[0],   // API has no date yet
          reactionTime: (r.avgReactionTime || 500) / 1000, // stored as ms int
          attentionScore: r.attentionScore || 0,
          clickFrequency: (r.hits || 0) + (r.falseAlarms || 0),
          missedTargets: r.misses || 0,
          impulsiveClicks: r.falseAlarms || 0,
          focusDuration: Math.round(r.durationSeconds || 0),
          riskLevel: r.riskLevel || "medium",
        }));
        MockData.setSessionHistory(childId, mappedSessions);
      }
    }

    renderStats(childId);
    renderHistory(childId);
    drawProgressChart();
  }

  // ---- Render Stats (latest session) ----
  function renderStats(childId) {
    const sessions = MockData.getSessionHistory(childId);
    if (sessions.length === 0) {
      document.getElementById("statReaction").textContent = "--";
      document.getElementById("statAttention").textContent = "--";
      document.getElementById("statClicks").textContent = "--";
      document.getElementById("statMissed").textContent = "--";
      document.getElementById("statImpulsive").textContent = "--";
      document.getElementById("statFocus").textContent = "--";
      document.getElementById("riskLevelBadge").textContent = "--";
      document.getElementById("riskLevelBadge").className = "risk-badge default";
      document.getElementById("riskDescription").textContent = "Start a session to see results.";
      return;
    }

    const latest = sessions[sessions.length - 1];
    document.getElementById("statReaction").textContent = latest.reactionTime.toFixed(2) + "s";
    document.getElementById("statAttention").textContent = latest.attentionScore + "%";
    document.getElementById("statClicks").textContent = latest.clickFrequency;
    document.getElementById("statMissed").textContent = latest.missedTargets;
    document.getElementById("statImpulsive").textContent = latest.impulsiveClicks;
    document.getElementById("statFocus").textContent = latest.focusDuration + "s";

    const badge = document.getElementById("riskLevelBadge");
    badge.textContent = latest.riskLevel.toUpperCase();
    badge.className = `risk-badge ${latest.riskLevel}`;

    const recs = MockData.recommendations;
    document.getElementById("riskDescription").textContent = recs[latest.riskLevel]?.text || "";

    const recText = document.getElementById("recText");
    if (recText) recText.textContent = recs[latest.riskLevel]?.text || "";

    const recCard = document.getElementById("recCard");
    if (recCard) {
      recCard.style.background = latest.riskLevel === "low"
        ? "linear-gradient(135deg, var(--color-green-50), var(--color-teal-50))"
        : latest.riskLevel === "medium"
          ? "linear-gradient(135deg, var(--color-yellow-50), var(--color-blue-50))"
          : "linear-gradient(135deg, var(--color-red-50), var(--color-yellow-50))";
    }
  }

  // ---- Render Session History Table ----
  function renderHistory(childId) {
    const tbody = document.getElementById("historyTableBody");
    const sessions = MockData.getSessionHistory(childId);
    tbody.innerHTML = "";

    if (sessions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:var(--color-gray-400); padding: var(--space-xl);">No sessions yet. Start a game to begin tracking.</td></tr>';
      return;
    }

    const sorted = [...sessions].sort((a, b) => new Date(b.date) - new Date(a.date));
    sorted.forEach(session => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${session.date}</td>
        <td>${session.reactionTime.toFixed(2)}s</td>
        <td>${session.attentionScore}%</td>
        <td>${session.clickFrequency}</td>
        <td>${session.missedTargets}</td>
        <td>${session.impulsiveClicks}</td>
        <td>${session.focusDuration}s</td>
        <td><span class="risk-badge ${session.riskLevel}">${session.riskLevel.toUpperCase()}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  // ---- Draw Progress Chart (Canvas-based, no library) ----
  function drawProgressChart() {
    const canvas = document.getElementById("progressChart");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const sessions = selectedChildId ? MockData.getSessionHistory(selectedChildId) : [];

    // Canvas sizing
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = 250 * dpr;
    canvas.style.width = rect.width + "px";
    canvas.style.height = "250px";
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = 250;
    const padding = { top: 30, right: 30, bottom: 50, left: 50 };
    const chartW = W - padding.left - padding.right;
    const chartH = H - padding.top - padding.bottom;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    if (sessions.length === 0) {
      ctx.fillStyle = "#9ca3af";
      ctx.font = "14px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("No data yet. Complete a session to see your progress.", W / 2, H / 2);
      return;
    }

    const sorted = [...sessions].sort((a, b) => new Date(a.date) - new Date(b.date));

    // Grid lines
    ctx.strokeStyle = "#f3f4f6";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(W - padding.right, y);
      ctx.stroke();
      ctx.fillStyle = "#9ca3af";
      ctx.font = "11px Inter, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText((100 - i * 25) + "%", padding.left - 8, y + 4);
    }

    const maxVal = 100;
    const getX = (i) => padding.left + (chartW / Math.max(sorted.length - 1, 1)) * i;
    const getY = (val) => padding.top + chartH - (val / maxVal) * chartH;

    // Attention Score line (purple)
    ctx.strokeStyle = "#6366f1";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    sorted.forEach((s, i) => {
      const x = getX(i), y = getY(s.attentionScore);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
    sorted.forEach((s, i) => {
      ctx.beginPath();
      ctx.arc(getX(i), getY(s.attentionScore), 5, 0, Math.PI * 2);
      ctx.fillStyle = "#6366f1";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Reaction Time line (teal — scaled: RT 0–1s → 0–100%)
    ctx.strokeStyle = "#14b8a6";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    sorted.forEach((s, i) => {
      const x = getX(i), y = getY(s.reactionTime * 100);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
    sorted.forEach((s, i) => {
      ctx.beginPath();
      ctx.arc(getX(i), getY(s.reactionTime * 100), 5, 0, Math.PI * 2);
      ctx.fillStyle = "#14b8a6";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // X-axis labels
    ctx.fillStyle = "#9ca3af";
    ctx.font = "11px Inter, sans-serif";
    ctx.textAlign = "center";
    sorted.forEach((s, i) => {
      ctx.fillText(s.date.slice(5), getX(i), H - padding.bottom + 20);
    });

    // Legend
    ctx.fillStyle = "#6366f1";
    ctx.fillRect(W - 160, 8, 12, 12);
    ctx.fillStyle = "#374151";
    ctx.font = "12px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Attention %", W - 142, 18);
    ctx.fillStyle = "#14b8a6";
    ctx.fillRect(W - 160, 26, 12, 12);
    ctx.fillStyle = "#374151";
    ctx.fillText("Reaction Time", W - 142, 36);
  }

  // ---- Handle Start Game Button ----
  function handleStartGame() {
    if (!selectedChildId) {
      AppModule.showModal("No Child Selected", "<p>Please select or add a child profile before starting a game session.</p>");
      return;
    }
    GameModule.setSelectedChild(selectedChildId);
    AppModule.navigate("game");
    GameModule.showStartOverlay();
  }

  // ---- Show Results Page ----
  function showResults() {
    const metrics = GameModule.getLastMetrics();
    if (!metrics) return;

    const child = children.find(c => c.id === (metrics.childId || selectedChildId));
    const childName = child ? child.name : "Child";

    document.getElementById("resultChildName").textContent = childName;
    document.getElementById("resultDate").textContent = metrics.date || new Date().toLocaleDateString();

    const badge = document.getElementById("riskBadgeLarge");
    badge.textContent = metrics.riskLevel.toUpperCase();
    badge.className = `risk-badge-large ${metrics.riskLevel}`;

    document.getElementById("rReaction").textContent = metrics.reactionTime.toFixed(2) + "s";
    document.getElementById("rAttention").textContent = metrics.attentionScore + "%";
    document.getElementById("rClicks").textContent = metrics.clickFrequency;
    document.getElementById("rMissed").textContent = metrics.missedTargets;
    document.getElementById("rImpulsive").textContent = metrics.impulsiveClicks;
    document.getElementById("rFocus").textContent = metrics.focusDuration + "s";

    const obsList = document.getElementById("observationsList");
    const observations = MockData.generateObservations(metrics);
    obsList.innerHTML = "";
    observations.forEach(obs => {
      const div = document.createElement("div");
      div.className = "observation-item";
      div.innerHTML = `
        <span class="observation-icon">${obs.icon}</span>
        <span>${obs.text}</span>
      `;
      obsList.appendChild(div);
    });

    const rec = MockData.recommendations[metrics.riskLevel];
    document.getElementById("resultRecText").textContent = rec ? rec.text : "";

    AppModule.navigate("results");
  }

  // ---- Handle Add Child Form ----
  async function handleAddChild(e) {
    e.preventDefault();

    const name = document.getElementById("childName").value.trim();
    const age = parseInt(document.getElementById("childAge").value, 10);
    const gender = document.getElementById("childGender").value;
    const notes = document.getElementById("childNotes").value.trim();

    if (!name || !age) {
      AppModule.showModal("Missing Fields", "<p>Please enter the child's name and age.</p>");
      return;
    }

    const parentId = AppModule.currentParent?.parentId;

    // Try API: POST /api/children/{parentId}
    const apiChild = await MockData.apiAddChild(parentId, {
      name,
      age,
      emoji: gender || "",   // Gender stored in the emoji field
    });

    let newChild;
    if (apiChild) {
      // API success — use the server-assigned ID
      newChild = {
        id: "child-" + apiChild.childId,
        name: apiChild.name,
        age: apiChild.age,
        gender: apiChild.emoji || "",
        notes: "",
        avatar: apiChild.name.charAt(0).toUpperCase(),
        apiId: apiChild.childId,
      };
      children.push(newChild);
      MockData.children = [...children];
    } else {
      // Fallback: local-only (demo mode / no backend)
      newChild = {
        id: "child-" + Date.now(),
        name,
        age,
        gender,
        notes,
        avatar: name.charAt(0).toUpperCase(),
        apiId: null,
      };
      children.push(newChild);
      MockData.children = [...children];
    }

    // Reset form
    document.getElementById("addChildForm").reset();

    // Switch to the dashboard page WITHOUT triggering a full reloadChildren().
    // A full reload would race against our just-added child and clear it in demo mode.
    // Instead: manually show the dashboard page, then render & select.
    document.querySelectorAll(".page").forEach(p => p.classList.add("page-hidden"));
    const dashPage = document.getElementById("page-dashboard");
    if (dashPage) dashPage.classList.remove("page-hidden");

    // Update parent name display
    if (AppModule.currentParent) {
      setParentName(AppModule.currentParent.name);
    }

    // Render the child list (new child is already in children[])
    selectedChildId = newChild.id;
    renderChildProfiles();

    // Select the new child (shows banner, loads stats)
    selectChild(newChild.id);

    // Scroll to top
    window.scrollTo(0, 0);
  }

  // ---- Update Parent Name Display ----
  function setParentName(name) {
    const el = document.getElementById("parentName");
    if (el) el.textContent = name;
  }

  // ---- Get Selected Child ID ----
  function getSelectedChildId() {
    return selectedChildId;
  }

  // ---- Public API ----
  return {
    init,
    renderChildProfiles,
    selectChild,
    renderStats,
    renderHistory,
    drawProgressChart,
    handleStartGame,
    showResults,
    handleAddChild,
    setParentName,
    getSelectedChildId,
    reloadChildren,
  };
})();
