import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Firebase Sandbox Configuration
const firebaseConfig = {
  apiKey: "AIzaSyAVl3a5YNSs77b18IPS_WyV9G9ukdx5kNI",
  authDomain: "cooma-timing-sandbox.firebaseapp.com",
  projectId: "cooma-timing-sandbox",
  storageBucket: "cooma-timing-sandbox.firebasestorage.app",
  messagingSenderId: "300803830674",
  appId: "1:300803830674:web:f52c38f8e1e66e77ff074b"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Direct Document Reference for Active Event
const activeEventDocRef = doc(db, "test_live_timing", "active_event");

let lastUpdateError = false; 

// Helper: Status Pill Generator
function makeStatusPill(status) {
  let color = "#888", icon = "";
  if (status === "DNS") { color = "#888"; icon = "⏸️"; }
  if (status === "DNF") { color = "orange"; icon = "⚠️"; }
  if (status === "DSQ") { color = "red"; icon = "⛔"; }

  return `<span class="status-pill" style="
    background:${color};
    color:white;
    border-radius:10px;
    padding:2px 6px;
    font-weight:bold;
    display:inline-flex;
    align-items:center;
    gap:4px;
  ">${icon} ${status}</span>`;
}

// Real-Time Listener
console.log("Connecting real-time Firestore stream (Native Objects)...");
onSnapshot(activeEventDocRef, (snapshot) => {
  const tsEl = document.getElementById("last-updated");

  try {
    if (!snapshot.exists()) {
      throw new Error("Active event document does not exist in Firestore.");
    }

    // Direct object reference (No JSON.parse)
    const data = snapshot.data();
    lastUpdateError = false;

    renderTimingPage(data, tsEl);

  } catch (err) {
    console.error("Real-time sync processing error:", err);
    lastUpdateError = true;

    if (tsEl) {
      tsEl.innerHTML = `
        <span class="error-icon">❌</span>
        <span class="update-text">Error loading data</span>
      `;
      tsEl.classList.add("stale");
      tsEl.title = err.message;
    }
  }
});

// Rendering Engine
function renderTimingPage(data, tsEl) {
  const outrightLeader = (data.drivers || [])
    .filter(d => d.best_time && d.best_time > 0)
    .sort((a, b) => a.best_time - b.best_time)[0];

  //Check if the event is a Billycart event
  const rawValue = data.is_billycart ?? data.billycart;
  const isBillycart = rawValue === true || String(rawValue).toLowerCase() === "true";


  // Outright Record Header
  const outrightEl = document.getElementById("outright-record");
  if (outrightEl) {
    outrightEl.innerHTML = "";

    if (!isBillycart && data.records && data.records.outright) {
      const rec = data.records.outright;
      const dateStr = rec.date
        ? new Date(rec.date).toLocaleDateString("en-AU", {
            year: "numeric", month: "short", day: "numeric"
          })
        : "";

      const recordPill = document.createElement("span");
      recordPill.className = "record-pill outright-record";
      recordPill.innerHTML = `
        <span class="record-icon">🏁</span>
        <span class="record-text">
          Outright Record: ${rec.fastestTime_s.toFixed(2)}s — ${rec.driver}, ${rec.vehicle}${dateStr ? `, ${dateStr}` : ""}
        </span>
      `;
      outrightEl.appendChild(recordPill);

      if (outrightLeader && outrightLeader.best_time < rec.fastestTime_s) {
        const newPill = document.createElement("span");
        newPill.className = "record-pill new-record";
        newPill.innerHTML = `
          <span class="record-icon">⚡</span>
          <span class="record-text">NEW RECORD!</span>
        `;
        outrightEl.appendChild(newPill);
      }
    }
  }

  // Last Updated Timestamp
  if (tsEl && data.generated) {
    const d = new Date(data.generated);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");

    const now = new Date();
    const ageSeconds = Math.floor((now - d) / 1000);

    let iconHTML = `<span class="update-icon"></span>`;
    let textHTML = `<span class="update-text">Updated: ${hh}:${mm}:${ss}</span>`;

    tsEl.classList.remove("pulse", "stale");

    if (ageSeconds > 30) {
      iconHTML = `<span class="error-icon">⚠️</span>`;
      tsEl.classList.add("stale");
    } else {
      tsEl.classList.add("pulse");
    }

    tsEl.innerHTML = iconHTML + textHTML;
  }

  // Driver Leaderboard
  const lbContainer = document.getElementById("leaderboard-items");
  if (lbContainer) {
    lbContainer.innerHTML = "";
    const top3 = (data.drivers || [])
      .filter(d => d.outright_pos && d.outright_pos <= 3)
      .sort((a, b) => a.outright_pos - b.outright_pos);
    top3.forEach(driver => {
      const div = document.createElement("div");
      let medalClass = driver.outright_pos === 1 ? "gold" : driver.outright_pos === 2 ? "silver" : "bronze";
      let medalIcon = driver.outright_pos === 1 ? "🥇" : driver.outright_pos === 2 ? "🥈" : "🥉";

      div.classList.add("lb-chip", medalClass);
      div.innerHTML = `
        <span class="lb-icon">${medalIcon}</span>
        <span class="lb-name">${driver.name}</span>
        <span class="lb-sub">${driver.best_time ? driver.best_time.toFixed(2) + "s" : ""}</span>
      `;
      lbContainer.appendChild(div);
    });
  }

  // Event Header
  const eventEl = document.getElementById("event-name");
  if (eventEl) eventEl.textContent = data.event_name || "Live Timing";

  const heats = data.heats || [];
  const thead = document.getElementById("table-head");
  const tbody = document.getElementById("table-body");

  const clubSection = document.getElementById("club-leaderboard-section");
  if (clubSection) {
    clubSection.style.display = data.include_points ? "block" : "none";
  }

  // Table Headers
  if (thead) {
    thead.innerHTML = "";
    const headRow = document.createElement("tr");

    ["No.", "Driver", "Vehicle"].forEach(h => {
      const th = document.createElement("th");
      th.textContent = h;
      headRow.appendChild(th);
    });

    if (data.include_points) {
      const thClub = document.createElement("th");
      thClub.textContent = "Club";
      headRow.appendChild(thClub);
    }  

    heats.forEach((h) => {
      if (data.use_split) {
        const thInter = document.createElement("th");
        thInter.textContent = `Sectors`;
        headRow.appendChild(thInter);
      }

      const thTime = document.createElement("th");
      thTime.textContent = `Run ${h}`;
      headRow.appendChild(thTime);
    });

    ["Best Time", "Class Gap", "Outright", "Out Gap"].forEach(h => {
      const th = document.createElement("th");
      th.textContent = h;
      headRow.appendChild(th);
    });

    if (data.include_points) {
      const thPoints = document.createElement("th");
      thPoints.textContent = "Points";
      headRow.appendChild(thPoints);
    }

    thead.appendChild(headRow);
  }

  // Table Body Rows
  if (tbody) {
    tbody.innerHTML = "";
    const grouped = {};
    (data.drivers || []).forEach(d => {
      const cls = d.class || "Unclassified";
      if (!grouped[cls]) grouped[cls] = [];
      grouped[cls].push(d);
    });
    const classNames = Object.keys(grouped).sort();

    classNames.forEach(cls => {
      const classRow = document.createElement("tr");
      classRow.classList.add("class-header-row");
      const tdHeader = document.createElement("td");
      tdHeader.colSpan = (data.include_points ? 4 : 3) + heats.length * (data.use_split ? 2 : 1) + (data.include_points ? 5 : 4);
      tdHeader.classList.add("class-header");

      let headerText = cls;
      let rec = data.records?.classes?.[cls];
      if (!rec && data.records?.classes) {
        for (const val of Object.values(data.records.classes)) {
          if (val.class === cls) {
            rec = val;
            break;
          }
        }
      }
      if (rec) {
        const dateStr = rec.date
          ? new Date(rec.date).toLocaleDateString("en-AU", {
              year: "numeric", month: "short", day: "numeric"
            })
          : "";

        headerText += `
          <span class="record-pill class-record">
            <span class="record-icon">🏁</span>
            <span class="record-text">
              Record: ${rec.fastestTime_s.toFixed(2)}s — ${rec.driver}, ${rec.vehicle}${dateStr ? `, ${dateStr}` : ""}
            </span>
          </span>
        `;

        const leader = grouped[cls].find(d => d.best_time && d.best_time > 0);
        if (leader && leader.best_time < rec.fastestTime_s) {
          headerText += `
            <span class="record-pill new-record">
              <span class="record-icon">⚡</span>
              <span class="record-text">NEW RECORD!</span>
            </span>
          `;
        }
      }

      tdHeader.innerHTML = headerText;
      classRow.appendChild(tdHeader);
      tbody.appendChild(classRow);

      grouped[cls].sort((a, b) => (a.best_time || 9999) - (b.best_time || 9999));
      grouped[cls].forEach((driver, idx) => {
        driver.class_pos = idx + 1;
        const tr = document.createElement("tr");
      
        [driver.number, driver.name, driver.vehicle].forEach(val => {
          const td = document.createElement("td");
          td.textContent = val || "";
          tr.appendChild(td);
        });
      
        if (data.include_points) {
          const tdClub = document.createElement("td");
          tdClub.textContent = driver.club || "";
          tr.appendChild(tdClub);
        }
      
   heats.forEach((h, i) => {
  const run = driver.runs?.[i];

  if (data.use_split) {
    const tdInter = document.createElement("td");
    
    // Access the split object and pull split1 directly
    const splitObj = driver.splits?.[i];
    const splitVal = splitObj?.split1;

    if (typeof splitVal === "number" && splitVal > 0) {
      const formattedVal = splitVal.toFixed(2);

      // Check object properties for highlighting
      const isGlobalBest = driver.global_best_inter_flags?.[i]?.split1_is_best;
      const isClassBest = driver.best_inter_flags?.[i]?.split1_is_best;

      if (isGlobalBest) {
        tdInter.innerHTML = `<span class="best-overall">${formattedVal}</span>`;
      } else if (isClassBest) {
        tdInter.innerHTML = `<span class="best-split">${formattedVal}</span>`;
      } else {
        tdInter.textContent = formattedVal;
      }
    }

    tr.appendChild(tdInter);
  }

  const tdTime = document.createElement("td");
  if (run) {
    if (run.status) {
      tdTime.innerHTML = makeStatusPill(run.status);
    } else if (run.time && run.time > 0) {
      if (driver.global_best_run_flags && driver.global_best_run_flags[i]) {
        tdTime.innerHTML = `<span class="best-overall">${run.time.toFixed(2)}</span>`;
      } else if (driver.best_run_flags && driver.best_run_flags[i]) {
        tdTime.innerHTML = `<span class="best-run">${run.time.toFixed(2)}</span>`;
      } else {
        tdTime.textContent = run.time.toFixed(2);
      }
    } else {
      tdTime.textContent = "";
    }
  } else {
    tdTime.textContent = "";
  }
  tr.appendChild(tdTime);
}); 
      
        const tdBest = document.createElement("td");
        if (driver.best_time && driver.best_time > 0) {
          tdBest.innerHTML = `<span class="best-run">${driver.best_time.toFixed(2)}</span>`;
        }
        tr.appendChild(tdBest);
      
        const tdClassGap = document.createElement("td");
        tdClassGap.textContent =
          driver.class_pos === 1
            ? "–"
            : driver.best_time && grouped[cls][0].best_time
              ? "+" + (driver.best_time - grouped[cls][0].best_time).toFixed(2)
              : "";
        tr.appendChild(tdClassGap);
      
        const tdOut = document.createElement("td");
        tdOut.textContent = driver.outright_pos || "";
        tr.appendChild(tdOut);
      
        const tdOutGap = document.createElement("td");
        tdOutGap.textContent =
          driver.outright_pos === 1
            ? "–"
            : driver.best_time && outrightLeader
              ? "+" + (driver.best_time - outrightLeader.best_time).toFixed(2)
              : "";
        tr.appendChild(tdOutGap);
      
        if (data.include_points) {
          const tdPoints = document.createElement("td");
          tdPoints.textContent = driver.points || "";
          tr.appendChild(tdPoints);
        }
      
        tbody.appendChild(tr);
      });
    });  
  }

  // Club Leaderboard
  if (data.include_points) {
    const clubContainer = document.getElementById("club-leaderboard-items");
    if (clubContainer) {
      clubContainer.style.display = "flex";
      clubContainer.innerHTML = "";
      const clubPoints = {};
      (data.drivers || []).forEach(d => {
        if (!d.club) return;
        if (!clubPoints[d.club]) clubPoints[d.club] = 0;
        clubPoints[d.club] += (d.club_points || d.points || 0);
      });
      Object.entries(clubPoints)
        .sort((a,b) => b[1]-a[1])
        .slice(0,3)
        .forEach(([club, points], idx) => {
          const div = document.createElement("div");
          let medalClass = idx === 0 ? "gold" : idx === 1 ? "silver" : "bronze";
          let medalIcon = idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉";

          div.classList.add("lb-chip", medalClass);
          div.innerHTML = `
            <span class="lb-icon">${medalIcon}</span>
            <span class="lb-name">${club}</span>
            <span class="lb-sub">${points} pts</span>
          `;
          clubContainer.appendChild(div);
        });
    }    
  } else {
    const clubContainer = document.getElementById("club-leaderboard-items");
    if (clubContainer) clubContainer.style.display = "none";
  }
}