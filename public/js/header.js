function renderAppHeader() {
  const headerHTML = `
    <header class="app-header">
      <div class="header-container">
        <div class="brand-logo">
          <span class="live-dot"></span>
          <span class="brand-title">HILLCLIMB LIVE</span>
        </div>

        <nav class="page-switcher" id="pageSwitcher">
          <a href="index.html" class="nav-tab" data-page="index.html">
            <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
            Live Timing
          </a>
          <a href="spectator.html" class="nav-tab" data-page="spectator.html">
            <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
            </svg>
            Active Run
          </a>
          <a href="results.html" class="nav-tab" data-page="results.html">
            <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 9H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6zm0 0v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9"/>
              <path d="M18 9h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2z"/>
            </svg>
            Results & Records
          </a>
          <a href="tv.html" class="nav-tab" data-page="tv.html">
            <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
              <line x1="8" y1="21" x2="16" y2="21"/>
              <line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
            TV Display
          </a>
        </nav>
      </div>
    </header>
  `;

  // Inject header into placeholder or top of body
  const placeholder = document.getElementById("header-placeholder");
  if (placeholder) {
    placeholder.innerHTML = headerHTML;
  } else {
    document.body.insertAdjacentHTML("afterbegin", headerHTML);
  }

  // Auto-detect current route and add 'active' class to matching tab
  const path = window.location.pathname.split("/").pop() || "index.html";
  const activeTab = document.querySelector(`.nav-tab[data-page="${path}"]`) || document.querySelector('.nav-tab[data-page="index.html"]');
  
  if (activeTab) {
    activeTab.classList.add("active");
  }
}

document.addEventListener("DOMContentLoaded", renderAppHeader);