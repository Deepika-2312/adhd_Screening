/* ============================================================
   NEUROPLAY KIDS – Main App Module
   Handles navigation, routing, authentication, and initialization.
   ============================================================ */

const AppModule = (() => {
  // ---- State ----
  let currentPage = "landing";
  let isLoggedIn = false;
  let currentParent = null;   // { parentId, name, email }

  // ---- Pages that require authentication ----
  const protectedPages = ["dashboard", "game", "memory", "add-child", "results", "recommendations"];

  // ---- DOM References ----
  let navLinks, navToggle;

  // ---- Initialize ----
  function init() {
    navLinks = document.getElementById("navLinks");
    navToggle = document.getElementById("navToggle");

    // Nav toggle for mobile
    navToggle.addEventListener("click", toggleMobileNav);

    // All static data-page navigation links (dynamic nav links added later)
    document.querySelectorAll("[data-page]").forEach(el => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        const page = el.getAttribute("data-page");
        navigate(page);
      });
    });

    // Auth forms
    document.getElementById("loginForm")?.addEventListener("submit", handleLogin);
    document.getElementById("signupForm")?.addEventListener("submit", handleSignup);

    // Modal close
    document.getElementById("modalCloseBtn")?.addEventListener("click", closeModal);
    document.getElementById("modalBackdrop")?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) closeModal();
    });

    // Restore session from localStorage
    const savedSession = localStorage.getItem("neuroplay_session");
    if (savedSession) {
      try {
        const session = JSON.parse(savedSession);
        // parentId may be null in demo mode — only name + email are required
        if (session && session.name && session.email) {
          isLoggedIn = true;
          currentParent = session;
        } else {
          localStorage.removeItem("neuroplay_session");
        }
      } catch (e) {
        localStorage.removeItem("neuroplay_session");
      }
    }

    // Render appropriate nav
    renderNavLinks();

    // Navigate to appropriate page
    if (isLoggedIn) {
      navigate("dashboard");
    } else {
      navigate("landing");
    }

    // Initialize sub-modules
    GameModule.init();
    MemoryModule.init();
    DashboardModule.init();

    // Handle window resize for chart
    let resizeTimeout;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        if (currentPage === "dashboard") {
          DashboardModule.drawProgressChart();
        }
      }, 250);
    });
  }

  // ---- Navigation ----
  function navigate(page) {
    // Auth guard
    if (protectedPages.includes(page) && !isLoggedIn) {
      page = "login";
    }

    // If going to game, ensure child is selected
    if (page === "game" && isLoggedIn) {
      const selectedId = DashboardModule.getSelectedChildId();
      if (!selectedId) {
        page = "dashboard";
        showModal("No Child Selected", "<p>Please select a child profile from the dashboard before starting a game.</p>");
      } else {
        setTimeout(() => GameModule.showStartOverlay(), 100);
      }
    }

    // If going to memory game, ensure child is selected
    if (page === "memory" && isLoggedIn) {
      const selectedId = DashboardModule.getSelectedChildId();
      if (!selectedId) {
        page = "dashboard";
        showModal("No Child Selected", "<p>Please select a child profile from the dashboard before starting the Memory game.</p>");
      } else {
        MemoryModule.setSelectedChild(selectedId);
        setTimeout(() => MemoryModule.showStartOverlay(), 100);
      }
    }

    // Hide all pages
    document.querySelectorAll(".page").forEach(p => {
      p.classList.add("page-hidden");
    });

    // Show target page
    const targetPage = document.getElementById("page-" + page);
    if (targetPage) {
      targetPage.classList.remove("page-hidden");
    } else {
      // 404 fallback
      const fallback = document.getElementById("page-404");
      if (fallback) fallback.classList.remove("page-hidden");
    }

    // Disclaimer bar (hide on 404)
    const disclaimer = document.getElementById("disclaimerBar");
    if (disclaimer) {
      disclaimer.style.display = page === "404" ? "none" : "block";
    }

    // Footer (hide on game page)
    const footer = document.getElementById("footer");
    if (footer) {
      footer.style.display = page === "game" ? "none" : "block";
    }

    currentPage = page;

    // Close mobile nav
    navLinks.classList.remove("open");

    // Scroll to top
    window.scrollTo(0, 0);

    // Page-specific rendering
    onNavigate(page);
  }

  // ---- Page-specific Actions ----
  function onNavigate(page) {
    switch (page) {
      case "dashboard":
        if (currentParent) {
          DashboardModule.setParentName(currentParent.name);
        }
        DashboardModule.reloadChildren(currentParent?.parentId).then(() => {
          DashboardModule.renderChildProfiles();
          DashboardModule.drawProgressChart();
          const selId = DashboardModule.getSelectedChildId();
          if (selId) {
            DashboardModule.renderStats(selId);
            DashboardModule.renderHistory(selId);
          }
        });
        break;
      case "game":
        GameModule.resetGame();
        break;
      case "memory":
        MemoryModule.resetGame();
        break;
      default:
        break;
    }
  }

  // ---- Render Navigation Links ----
  function renderNavLinks() {
    navLinks.innerHTML = "";

    if (isLoggedIn) {
      addNavLink("dashboard", "Dashboard", navLinks);
      addNavLink("game", "Target Game", navLinks);
      addNavLink("memory", "Memory Game", navLinks);
      addNavLink("about", "About", navLinks);
      addNavLink("logout", "Sign Out", navLinks);
    } else {
      addNavLink("landing", "Home", navLinks);
      addNavLink("about", "About", navLinks);
      addNavLink("login", "Sign In", navLinks);
      addNavLink("signup", "Get Started", navLinks, "btn btn-primary");
    }
  }

  function addNavLink(page, label, container, extraClass = "") {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.setAttribute("data-page", page);
    a.textContent = label;
    if (extraClass) a.className = extraClass;
    a.addEventListener("click", (e) => {
      e.preventDefault();
      if (page === "logout") {
        handleLogout();
      } else {
        navigate(page);
      }
    });
    li.appendChild(a);
    container.appendChild(li);
  }

  // ---- Mobile Nav Toggle ----
  function toggleMobileNav() {
    navLinks.classList.toggle("open");
  }

  // ---- Login Handler ----
  async function handleLogin(e) {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || password.length < 6) {
      showModal("Login Failed", "<p>Please enter a valid email and a password with at least 6 characters.</p>");
      return;
    }

    // ---- Try backend API first ----
    const apiParent = await MockData.apiLogin(email, password);
    if (apiParent) {
      isLoggedIn = true;
      currentParent = {
        parentId: apiParent.parentId,
        name: apiParent.name,
        email: apiParent.email,
        offlineMode: false,
      };
      localStorage.setItem("neuroplay_session", JSON.stringify(currentParent));
      renderNavLinks();
      navigate("dashboard");
      e.target.reset();
      return;
    }

    // ---- Backend unreachable — fall back to local/demo mode ----
    // Accept any valid credentials so the app is always usable.
    // Derive a display name from the email (e.g. "jane.doe@..." → "Jane Doe").
    const derivedName = email
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, c => c.toUpperCase()) || "User";

    isLoggedIn = true;
    currentParent = { parentId: null, name: derivedName, email, offlineMode: true };
    localStorage.setItem("neuroplay_session", JSON.stringify(currentParent));
    renderNavLinks();
    navigate("dashboard");

    // Show a non-blocking notice (not a blocking error)
    showModal(
      "Running in Offline Mode",
      `<p>The server could not be reached. You are logged in as <strong>${derivedName}</strong> in local demo mode.</p>
       <p style="margin-top:8px; color:var(--color-gray-500); font-size:0.875rem;">Data will not be saved to the database until the server is available.</p>`
    );

    e.target.reset();
  }

  // ---- Signup Handler ----
  async function handleSignup(e) {
    e.preventDefault();

    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;

    if (!name || !email || password.length < 6) {
      showModal("Sign Up Failed", "<p>Please fill in all fields. Password must be at least 6 characters.</p>");
      return;
    }

    // ---- Try backend API first ----
    const apiParent = await MockData.apiSignup(name, email, password);
    if (apiParent) {
      isLoggedIn = true;
      currentParent = {
        parentId: apiParent.parentId,
        name: apiParent.name,
        email: apiParent.email,
        offlineMode: false,
      };
      localStorage.setItem("neuroplay_session", JSON.stringify(currentParent));
      renderNavLinks();
      navigate("dashboard");
      e.target.reset();
      return;
    }

    // ---- Backend unreachable — local demo mode ----
    isLoggedIn = true;
    currentParent = { parentId: null, name, email, offlineMode: true };
    localStorage.setItem("neuroplay_session", JSON.stringify(currentParent));
    renderNavLinks();
    navigate("dashboard");

    showModal(
      "Running in Offline Mode",
      `<p>Account created locally for <strong>${name}</strong>. The server could not be reached.</p>
       <p style="margin-top:8px; color:var(--color-gray-500); font-size:0.875rem;">Data will not be saved to the database until the server is available.</p>`
    );

    e.target.reset();
  }

  // ---- Logout Handler ----
  function handleLogout() {
    isLoggedIn = false;
    currentParent = null;
    localStorage.removeItem("neuroplay_session");
    MockData.children = [];
    renderNavLinks();
    navigate("landing");
  }

  // ---- Modal ----
  function showModal(title, content) {
    document.getElementById("modalBody").innerHTML = `<h3>${title}</h3>${content}`;
    document.getElementById("modalBackdrop").classList.remove("page-hidden");
    document.getElementById("modalBackdrop").style.display = "flex";
  }

  function closeModal() {
    document.getElementById("modalBackdrop").classList.add("page-hidden");
    document.getElementById("modalBackdrop").style.display = "none";
  }

  // ---- Public API ----
  return {
    init,
    navigate,
    showModal,
    closeModal,
    get isLoggedIn() { return isLoggedIn; },
    get currentPage() { return currentPage; },
    get currentParent() { return currentParent; },
  };
})();

// ---- Boot the App ----
document.addEventListener("DOMContentLoaded", () => {
  AppModule.init();
});
