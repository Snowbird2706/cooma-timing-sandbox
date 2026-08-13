import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, doc, getDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// --- FIREBASE CONFIGURATION CONFIG ---
const firebaseConfig = {
  apiKey: "AIzaSyAVl3a5YNSs77b18IPS_WyV9G9ukdx5kNI",
  authDomain: "cooma-timing-sandbox.firebaseapp.com",
  projectId: "cooma-timing-sandbox",
  storageBucket: "cooma-timing-sandbox.firebasestorage.app",
  messagingSenderId: "300803830674",
  appId: "1:300803830674:web:f52c38f8e1e66e77ff074b"
};

// Initialize Cloud Services
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// DOM Target Selectors
const eventSelect = document.getElementById("event-select");
const recordsToggleBtn = document.getElementById("records-toggle-btn");
const leaderboardRoot = document.getElementById("leaderboard-root");
const globalSearchInput = document.getElementById("global-driver-search");
const globalSearchBtn = document.getElementById("search-btn");
const historySearchResults = document.getElementById("history-search-results");

// SAFE INDIVIDUAL RUN LAYOUT GENERATOR (Compacted for Single-Row Layout)
const renderRunCard = (runObj, splitObj = null, isBestRun = false) => {
    if (runObj && typeof runObj === 'object' && runObj.status) {
        return `
            <div style="width: 70px; display: flex; align-items: center; justify-content: center; color: #dc3545; background: rgba(220, 53, 69, 0.1); border-radius: 4px; font-size: 0.85rem; font-weight: bold; flex-shrink: 0;">
                ${runObj.status}
            </div>
        `;
    }

    let numericTime = null;
    if (typeof runObj === 'number') {
        numericTime = runObj;
    } else if (runObj && typeof runObj === 'object' && runObj.time !== undefined && runObj.time !== null) {
        numericTime = typeof runObj.time === 'number' ? runObj.time : parseFloat(runObj.time);
    } else if (typeof runObj === 'string') {
        numericTime = parseFloat(runObj);
    }

    if (numericTime === null || isNaN(numericTime) || numericTime <= 0) {
        return `<div style="width: 70px; display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.15); font-family: monospace; flex-shrink: 0;">--.--</div>`;
    }

    let splitDisplay = "";
    if (splitObj && splitObj.split1 !== undefined && splitObj.split1 !== null && splitObj.split1 > 0) {
        splitDisplay = `<div style="font-size: 0.6rem; color: var(--text-muted); line-height: 1; margin-bottom: 2px;">S1: ${parseFloat(splitObj.split1).toFixed(2)}</div>`;
    }

    const highlightStyle = isBestRun ? 'color: #28a745; font-weight: 800; background: rgba(40, 167, 69, 0.1); border: 1px solid rgba(40, 167, 69, 0.3);' : 'color: var(--text-main); background: rgba(255,255,255,0.03); border: 1px solid transparent;';

    return `
        <div style="width: 70px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4px; border-radius: 4px; flex-shrink: 0; ${highlightStyle}">
            ${splitDisplay}
            <div style="font-family: monospace; font-size: 0.95rem; line-height: 1;">${numericTime.toFixed(2)}</div>
        </div>
    `;
};

// --- CLASS KEY SORTING LOGIC ---
function sortClassNamesArray(classNamesList) {
    return classNamesList.sort((a, b) => {
        const getClassScore = (name) => {
            let clean = name.trim().toLowerCase();
            let typeWeight = 900000; 
            
            if (clean.startsWith("1-2")) {
                typeWeight = 100000;
            } else if (clean.startsWith("3")) {
                typeWeight = 200000;
            } else if (clean.startsWith("4")) {
                typeWeight = 300000;
            } else if (clean.startsWith("5")) {
                typeWeight = 400000;
            }
            
            let capacityWeight = 0;
            if (clean.includes("over")) {
                const overMatch = clean.match(/over\s*(\d+)/);
                if (overMatch && overMatch[1]) {
                    capacityWeight = parseInt(overMatch[1], 10) + 10000; 
                }
            } else {
                const rangeMatch = clean.match(/(\d+)\s*-\s*\d+cc/);
                if (rangeMatch && rangeMatch[1]) {
                    capacityWeight = parseInt(rangeMatch[1], 10);
                } else {
                    const basicNumbers = clean.match(/\d+/g);
                    if (basicNumbers && basicNumbers.length > 1) {
                        capacityWeight = parseInt(basicNumbers[1], 10);
                    }
                }
            }
            
            let modifier = 0;
            if (clean.includes("awd") || clean.includes("sv")) {
                modifier = 5000; 
            }

            return typeWeight + capacityWeight + modifier;
        };

        return getClassScore(a) - getClassScore(b);
    });
}


// --- CENTRAL VIEW RESET ---
function resetAllViews() {
    // 1. Wipe content containers
    if (leaderboardRoot) leaderboardRoot.innerHTML = "";
    if (historySearchResults) historySearchResults.innerHTML = "";

    // 2. Clear input controls
    if (eventSelect) eventSelect.value = "";
    if (globalSearchInput) globalSearchInput.value = "";

    // 3. Reset Track Records button back to inactive green state
    if (recordsToggleBtn) {
        recordsToggleBtn.style.background = "#28a745";
        recordsToggleBtn.innerHTML = "🏆 View Track Records";
    }
}


// --- 1. POPULATE DROPDOWN FROM EVENTS ARCHIVE ---
async function loadDropdown() {
    try {
        const archiveRef = collection(db, "events_archive");
        const querySnapshot = await getDocs(archiveRef);
        
        eventSelect.innerHTML = '<option value="">-- Select Event --</option>'; 
        
        const docs = [];
        querySnapshot.forEach((docSnap) => {
            docs.push({ id: docSnap.id, data: docSnap.data() });
        });

        // Sort descending (newest first assuming IDs/Dates start with YYYY)
        docs.sort((a, b) => b.id.localeCompare(a.id));

        docs.forEach(({ id, data }) => {
            const option = document.createElement("option");
            option.value = id;

            const rawName = data.display_name || data.event_name || data.EventName || "Hillclimb Event";
            let datePrefix = data.date || data.Date || "";

            // Fallback: If no explicit date field exists, try extracting YYYY-MM-DD or YYYY_MM_DD from doc.id
            if (!datePrefix) {
                const match = id.match(/^(\d{4}[-_]\d{2}[-_]\d{2})/);
                if (match) {
                    datePrefix = match[1].replace(/_/g, '-');
                }
            }

            // Date-First Format: "2026-03-22 — Mt Gladstone Hillclimb"
            option.textContent = datePrefix ? `${datePrefix} — ${rawName}` : rawName;
            eventSelect.appendChild(option);
        });
    } catch (err) {
        console.error("Error populating event dropdown from archive: ", err);
    }
}

// --- 2. RENDER RESULTS FROM ARCHIVED EVENT DOCUMENT ---
async function loadResults(eventId) {
    if (!eventId) {
        resetAllViews();
        return;
    }

    // Save eventId before wiping inputs
    const selectedEvent = eventId;

    resetAllViews();

    // Re-set the dropdown value after global reset
    if (eventSelect) eventSelect.value = selectedEvent;

    leaderboardRoot.innerHTML = "<div style='text-align:center; color:var(--text-muted); padding: 40px;'>Loading event snapshot payload...</div>";
    
    try {
        const docRef = doc(db, "events_archive", eventId);
        const docSnap = await getDoc(docRef);

        leaderboardRoot.innerHTML = ""; 

        if (!docSnap.exists()) {
            leaderboardRoot.innerHTML = "<div style='text-align:center; color:var(--text-muted); padding: 40px;'>No timing snapshot found for this event date.</div>";
            return;
        }

        const eventData = docSnap.data();

        // Handles both boolean true and truthy checks safely
        const includePoints = eventData.include_points === true || eventData.include_points === "true";

        // =========================================================================
        // 🏆 CLUB LEADERBOARD (Only renders if includePoints is true & data exists)
        // =========================================================================
        const clubData = eventData.club_leaderboard || eventData.clubLeaderboard;

        if (includePoints && Array.isArray(clubData) && clubData.length > 0) {
            // 1. Sort clubs descending by points
            const sortedClubs = [...clubData].sort((a, b) => {
            const ptsA = a.points ?? a.Points ?? 0;
            const ptsB = b.points ?? b.Points ?? 0;
            return ptsB - ptsA;
        });

        // 2. Build Club Leaderboard Banner
        let clubHTML = `
            <div class="club-leaderboard-card" style="background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; padding: 16px; margin-bottom: 28px;">
                <div style="font-size: 0.85rem; font-weight: 700; color: #17a2b8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 12px;">
                    🏆 Tri Series Championship Points
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 10px;">
        `;

        sortedClubs.forEach((item, index) => {
            const clubName = item.club || item.Club || "Unknown Club";
            const pts = item.points ?? item.Points ?? 0;
            const rank = index + 1;
        
            const isP1 = rank === 1;
            const badgeBg = isP1 ? 'rgba(212, 175, 55, 0.12)' : 'rgba(255, 255, 255, 0.04)';
            const badgeBorder = isP1 ? 'rgba(212, 175, 55, 0.4)' : 'rgba(255, 255, 255, 0.08)';
            const rankColor = isP1 ? '#d4af37' : 'var(--text-muted)';

            clubHTML += `
                <div style="background: ${badgeBg}; border: 1px solid ${badgeBorder}; border-radius: 6px; padding: 8px 14px; display: flex; align-items: center; gap: 12px; min-width: 150px;">
                    <span style="font-weight: 800; font-size: 0.9rem; color: ${rankColor};">P${rank}</span>
                    <span style="font-weight: 700; font-size: 1rem; color: #fff; flex-grow: 1;">${clubName}</span>
                    <span style="font-weight: 800; font-size: 1.1rem; color: #17a2b8;">${pts} <span style="font-size: 0.75rem; font-weight: 500; color: var(--text-muted);">pts</span></span>
                </div>
            `;
        });

        clubHTML += `
                </div>
            </div>
        `;

        leaderboardRoot.insertAdjacentHTML('beforeend', clubHTML);
    }
        
        let driversList = [];
        if (Array.isArray(eventData.drivers)) {
            driversList = eventData.drivers;
        } else if (eventData.drivers && typeof eventData.drivers === 'object') {
            driversList = Object.values(eventData.drivers);
        }

        if (driversList.length === 0) {
            leaderboardRoot.innerHTML = "<div style='text-align:center; color:var(--text-muted); padding: 40px;'>No competitor data archived in this snapshot.</div>";
            return;
        }

        const classesGrouped = {};
        let allDriversWithTimes = [];

        driversList.forEach((driver) => {
            const className = driver.class || driver.Class || "Unclassified Spec";

            if (!classesGrouped[className]) {
                classesGrouped[className] = [];
            }
            classesGrouped[className].push(driver);

            let driverBest = null;
            if (driver.best_time !== undefined && driver.best_time !== null && driver.best_time > 0) {
                driverBest = parseFloat(driver.best_time);
            } else if (driver.fastestRun_s !== undefined && driver.fastestRun_s > 0) {
                driverBest = parseFloat(driver.fastestRun_s);
            } else if (driver.FastestRun) {
                let parsed = parseFloat(driver.FastestRun);
                if (!isNaN(parsed) && parsed > 0) driverBest = parsed;
            }

            if (driverBest !== null && !isNaN(driverBest)) {
                driver._computed_best = driverBest; // Store for sorting
                allDriversWithTimes.push(driver);
            }
        });

        // 1. TOP 3 OUTRIGHT PODIUM
        allDriversWithTimes.sort((a, b) => a._computed_best - b._computed_best);
        const top3 = allDriversWithTimes.slice(0, 3);

        if (top3.length > 0) {
            let podiumHTML = `
                <div class="podium-leaderboard-card" style="background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; padding: 16px; margin-bottom: 28px;">
                    <div style="font-size: 0.85rem; font-weight: 700; color: #d4af37; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 12px;">
                        ⚡ Outright Podium
                    </div>
                    <div style="display: flex; flex-wrap: wrap; gap: 10px;">
            `;
    
            const medals = ['🥇', '🥈', '🥉'];
            const ranks = ['P1', 'P2', 'P3'];
            const colors = ['#d4af37', '#c0c0c0', '#cd7f32'];
            const bgs = ['rgba(212, 175, 55, 0.12)', 'rgba(192, 192, 192, 0.10)', 'rgba(205, 127, 50, 0.10)'];
            const borders = ['rgba(212, 175, 55, 0.4)', 'rgba(192, 192, 192, 0.3)', 'rgba(205, 127, 50, 0.3)'];

            top3.forEach((driver, index) => {
                const timeStr = parseFloat(driver._computed_best).toFixed(2) + "s";
                const numStr = driver.number ?? driver.carNumber ?? "";
                const driverName = driver.name || driver.Driver || "Unknown Competitor";
                const vehicleName = driver.vehicle || driver.Vehicle || "Race Spec";
        
                podiumHTML += `
                    <div style="background: ${bgs[index]}; border: 1px solid ${borders[index]}; border-radius: 6px; padding: 8px 14px; display: flex; align-items: center; gap: 12px; flex: 1; min-width: 220px;">
                        <span style="font-weight: 800; font-size: 1rem; color: ${colors[index]}; white-space: nowrap;">${medals[index]} ${ranks[index]}</span>
                        <div style="flex-grow: 1; line-height: 1.25; min-width: 0;">
                            <div style="font-weight: 700; font-size: 0.95rem; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${driverName} ${numStr ? '<span style="color: #007bff; font-size: 0.8rem; font-weight: 600;">#' + numStr + '</span>' : ''}
                            </div>
                            <div style="font-size: 0.75rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${vehicleName}
                            </div>
                        </div>
                        <span style="font-weight: 800; font-size: 1.1rem; color: #28a745; font-family: monospace; white-space: nowrap;">${timeStr}</span>
                    </div>
                `;
            });
    
            podiumHTML += `
                    </div>
                </div>
            `;
            leaderboardRoot.insertAdjacentHTML('beforeend', podiumHTML);
        }       

        // 2. CLASS LEADERBOARDS (SINGLE ROW LAYOUT)
        const sortedClassNames = sortClassNamesArray(Object.keys(classesGrouped));

        sortedClassNames.forEach((className) => {
            const driversInClass = classesGrouped[className];

            driversInClass.sort((a, b) => {
                if (a.class_pos && b.class_pos) return a.class_pos - b.class_pos;
                let timeA = parseFloat(a.best_time || a.fastestRun_s || a.FastestRun || 9999);
                let timeB = parseFloat(b.best_time || b.fastestRun_s || b.FastestRun || 9999);
                return timeA - timeB;
            });

            const classHeaderHTML = `
                <div class="class-group-header" style="
                    margin: 28px 0 8px 0; 
                    padding-bottom: 8px; 
                    border-bottom: 2px solid rgba(255, 255, 255, 0.05);
                    color: var(--text-main);
                    font-size: 1.1rem;
                    font-weight: 600;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;">
                    <span>🏁 ${className}</span>
                    <span style="font-size: 0.8rem; color: var(--text-muted); font-weight: 400;">
                        ${driversInClass.length} Competitor${driversInClass.length > 1 ? 's' : ''}
                    </span>
                </div>
            `;
            leaderboardRoot.insertAdjacentHTML('beforeend', classHeaderHTML);

            driversInClass.forEach((driver) => {
                const runsArray = driver.runs || driver.Runs || [];
                const splitsArray = driver.splits || [];
                const bestFlags = driver.best_run_flags || [];

                const competitorName = driver.name || driver.Driver || "Unknown Competitor";
                const carNumber = driver.number !== undefined ? `#${driver.number}` : "";
                const vehicleName = driver.vehicle || driver.Vehicle || "Race Spec Machine";
                const clubName = driver.club ? `(${driver.club})` : "";
                
                const classPos = driver.class_pos ? `P${driver.class_pos}` : "-";
                const gapClass = driver.gap_class && driver.gap_class !== "-" ? `+${driver.gap_class}` : "";

                // BUILD POINTS DISPLAY BASED ON ROOT FLAG
                let ptsDisplay = "";
                if (includePoints) {
                    const rawPts = driver.points ?? driver.Points ?? driver.pts ?? 0;
                    ptsDisplay = `<div style="font-size: 0.9rem; font-weight: 600; color: #17a2b8;">${rawPts} pts</div>`;
                }

                let bestTimeDisplay = "--.--";
                if (driver.best_time !== undefined && driver.best_time !== null) {
                    bestTimeDisplay = parseFloat(driver.best_time).toFixed(2) + "s";
                } else if (driver.fastestRun_s) {
                    bestTimeDisplay = parseFloat(driver.fastestRun_s).toFixed(2) + "s";
                }

                // Dynamic coloring for P1
                const isP1 = classPos === 'P1';
                const posColor = isP1 ? '#d4af37' : '#fff';
                const rowBorder = isP1 ? 'border-left: 3px solid #d4af37;' : 'border-left: 3px solid transparent;';

                const driverRowHTML = `
                    <div class="driver-row" style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; margin-bottom: 6px; background: rgba(255,255,255,0.03); border-radius: 6px; ${rowBorder}">
                        
                        <!-- Position & Identity -->
                        <div style="display: flex; align-items: center; gap: 16px; width: 35%; min-width: 220px;">
                            <div style="font-weight: 800; font-size: 1.2rem; color: ${posColor}; width: 30px;">${classPos}</div>
                            <div style="line-height: 1.3;">
                                <div style="font-size: 1.05rem; font-weight: 700; color: #fff;">${competitorName} <span style="color: #007bff; font-size: 0.9rem; font-weight: 600;">${carNumber}</span></div>
                                <div style="font-size: 0.8rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px;">${vehicleName} ${clubName}</div>
                            </div>
                        </div>

                       <!-- Run Sequence (Gives 52% of row width + tighter 4px gap to guarantee all 6 fit) -->
                        <div class="runs-container" style="display: flex; gap: 5px; flex-grow: 1; justify-content: center; align-items: stretch; overflow-x: auto; padding: 2px 0;">
                            ${renderRunCard(runsArray[0], splitsArray[0], bestFlags[0])}
                            ${renderRunCard(runsArray[1], splitsArray[1], bestFlags[1])}
                            ${renderRunCard(runsArray[2], splitsArray[2], bestFlags[2])}
                            ${renderRunCard(runsArray[3], splitsArray[3], bestFlags[3])}
                            ${renderRunCard(runsArray[4], splitsArray[4], bestFlags[4])}
                            ${renderRunCard(runsArray[5], splitsArray[5], bestFlags[5])}
                        </div>

                        <!-- Time & Points -->
                        <div style="display: flex; align-items: center; justify-content: flex-end; gap: 20px; width: 25%; min-width: 180px;">
                            <div style="text-align: right; line-height: 1.3;">
                                <div style="font-size: 0.8rem; color: var(--text-muted);">${gapClass}</div>
                                ${ptsDisplay}
                            </div>
                            <div style="text-align: right; min-width: 80px;">
                                <div style="font-size: 1.3rem; font-weight: 800; color: #28a745; font-family: monospace;">${bestTimeDisplay}</div>
                            </div>
                        </div>      

                    </div>
                `;
                leaderboardRoot.insertAdjacentHTML('beforeend', driverRowHTML);
            });
        });

    } catch (err) {
        console.error("Error reading archive snapshot: ", err);
        leaderboardRoot.innerHTML = "<div style='color:red; text-align:center; padding: 20px;'>Database transmission error. Check F12 Console.</div>";
    }
}

// --- 3. TRACK RECORDS ---
async function loadTrackRecords() {
    resetAllViews();

    // Set Track Records button to active blue state
    if (recordsToggleBtn) {
        recordsToggleBtn.style.background = "#007bff";
        recordsToggleBtn.innerHTML = "🏆 Viewing All-Time Records";
    }

    leaderboardRoot.innerHTML = "<div style='text-align:center; color:var(--text-muted); padding: 40px;'>Accessing absolute benchmarking logbooks...</div>";

    try {
        const recordsQuery = collection(db, "records");
        const snapshot = await getDocs(recordsQuery);
        leaderboardRoot.innerHTML = "";

        if (snapshot.empty) {
            leaderboardRoot.innerHTML = "<div style='text-align:center; color:var(--text-muted); padding: 40px;'>The global 'records' collection is empty.</div>";
            return;
        }

        const recordsMap = {};
        let outrightRecordData = null;

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const docId = docSnap.id;

            if (docId === "outright" || data.class === "outright") {
                outrightRecordData = data;
            } else {
                const className = data.class || docId;
                recordsMap[className] = data;
            }
        });

        if (outrightRecordData) {
            const outrightDriver = outrightRecordData.driver || "Unknown Top Gun";
            const outrightCar = outrightRecordData.vehicle || "Race Spec Machine";
            let outrightTime = "--.--";
            
            if (outrightRecordData.fastestTime_s !== undefined) {
                outrightTime = parseFloat(outrightRecordData.fastestTime_s).toFixed(2) + "s";
            }

            let outrightDateDisplay = "Legendary Run";
            if (outrightRecordData.date && typeof outrightRecordData.date.toDate === 'function') {
                outrightDateDisplay = outrightRecordData.date.toDate().toLocaleDateString('en-AU', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                });
            }

            const outrightHTML = `
                <div class="outright-hero-card" style="
                    margin: 20px 0 30px 0; 
                    padding: 24px; 
                    background: linear-gradient(135deg, #d4af37, #aa7c11); 
                    border-radius: 12px; 
                    box-shadow: 0 4px 15px rgba(0,0,0,0.3);
                    color: #000;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;">
                    <div>
                        <span style="text-transform: uppercase; font-weight: 800; font-size: 0.85rem; letter-spacing: 1px; display: block; color: rgba(0,0,0,0.6);">👑 Outright Track Record</span>
                        <strong style="font-size: 1.8rem; display: block; line-height: 1.2; margin: 4px 0;">${outrightDriver}</strong>
                        <span style="font-weight: 600; font-size: 1rem; color: rgba(0,0,0,0.7);">${outrightCar}</span>
                    </div>
                    <div style="text-align: right;">
                        <span style="font-size: 2.5rem; font-weight: 900; display: block; line-height: 1;">${outrightTime}</span>
                        <small style="font-weight: 700; color: rgba(0,0,0,0.5); font-size: 0.8rem;">Set: ${outrightDateDisplay}</small>
                    </div>
                </div>
                
                <div style="margin: 20px 0 16px 0; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.1); font-size: 1.2rem; font-weight: 600; color: var(--text-main);">
                    🏁 Official Class Records
                </div>
            `;
            leaderboardRoot.insertAdjacentHTML('beforeend', outrightHTML);
        } else {
            leaderboardRoot.innerHTML = `
                <div style="margin: 20px 0 24px 0; padding: 12px; background: rgba(40, 167, 69, 0.1); border: 1px solid rgba(40, 167, 69, 0.2); border-radius: 8px; color: #fff; text-align: center; font-weight: 600;">
                    ⭐ Absolute Benchmark Registry
                </div>
            `;
        }

        const sortedClassNames = sortClassNamesArray(Object.keys(recordsMap));

        sortedClassNames.forEach((className) => {
            const data = recordsMap[className];
            const driverName = data.driver || "Vacant Entry";
            const carName = data.vehicle || "Not Specified";
            
            let dateDisplay = "Legacy Era";
            if (data.date && typeof data.date.toDate === 'function') {
                dateDisplay = data.date.toDate().toLocaleDateString('en-AU', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                });
            }
            
            let recordTime = "--.--";
            if (data.fastestTime_s !== undefined && data.fastestTime_s !== null) {
                let parsedTime = parseFloat(data.fastestTime_s);
                if (!isNaN(parsedTime)) recordTime = parsedTime.toFixed(2) + "s";
            }

            const recordCardHTML = `
                <div class="driver-row" style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; margin-bottom: 8px; background: rgba(0,0,0,0.15); border-radius: 6px; border-left: 4px solid #28a745;">
                    <div style="line-height: 1.3;">
                        <div style="color: #28a745; font-size: 0.8rem; font-weight: 700; text-transform: uppercase;">${className}</div>
                        <div style="font-size: 1.1rem; font-weight: 700; color: #fff;">${driverName}</div>
                        <div style="font-size: 0.85rem; color: var(--text-muted);">${carName}</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 1.6rem; font-weight: 800; color: #fff; font-family: monospace;">${recordTime}</div>
                        <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">Set: ${dateDisplay}</div>
                    </div>
                </div>
            `;
            leaderboardRoot.insertAdjacentHTML('beforeend', recordCardHTML);
        });

    } catch (err) {
        console.error("Failed to query global records collection parameters: ", err);
        leaderboardRoot.innerHTML = "<div style='color:red; text-align:center; padding: 20px;'>Failed loading Track Records.</div>";
    }
}

// --- 4. HISTORICAL DRIVER LOOKUP IN ARCHIVES ---
async function searchDriverHistory() {
    if (!globalSearchInput || !historySearchResults) return;
    
    const rawInput = globalSearchInput.value.trim();
    if (!rawInput) return;

    resetAllViews();

    // Re-populate the search field with the active query after global reset
    if (globalSearchInput) globalSearchInput.value = rawInput;

    historySearchResults.innerHTML = "<div style='text-align:center; color:var(--text-muted); padding:30px;'>Scouring archived race logs...</div>";

    try {
        const queryName = rawInput.toLowerCase();
        const archiveRef = collection(db, "events_archive");
        const querySnapshot = await getDocs(archiveRef);
        
        historySearchResults.innerHTML = "";
        let matchCount = 0;

        let historyCardsHTML = `
            <div style="margin: 32px 0 16px 0; font-size: 1.2rem; font-weight: 600; color: var(--text-main); border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                📋 Historical Performance Tracking for "${rawInput}"
            </div>
        `;

        querySnapshot.forEach((docSnap) => {
            const eventId = docSnap.id;
            const eventData = docSnap.data();

            let driversList = [];
            if (Array.isArray(eventData.drivers)) {
                driversList = eventData.drivers;
            } else if (eventData.drivers && typeof eventData.drivers === 'object') {
                driversList = Object.values(eventData.drivers);
            }

            driversList.forEach((driver) => {
                const driverName = (driver.name || driver.Driver || "").toLowerCase();
                
                if (driverName.includes(queryName)) {
                    matchCount++;
                    const runsArray = driver.runs || driver.Runs || [];
                    const splitsArray = driver.splits || [];
                    const bestFlags = driver.best_run_flags || [];
                    const formattedEventName = eventData.event_name || eventData.EventName || `Event (${eventId})`;

                    const carNumber = driver.number !== undefined ? `#${driver.number}` : "";
                    const clubName = driver.club ? `(${driver.club})` : "";
                    const classPos = driver.class_pos ? `P${driver.class_pos}` : "-";
                    const gapClass = driver.gap_class && driver.gap_class !== "-" ? `+${driver.gap_class}` : "";
                    const ptsDisplay = (driver.points !== undefined && driver.points !== null) 
                    ? `<div style="font-size: 0.9rem; font-weight: 600; color: #17a2b8;">${driver.points} pts</div>` 
                    : '';

                    let bestTimeDisplay = "--.--";
                    if (driver.best_time !== undefined && driver.best_time !== null) {
                        bestTimeDisplay = parseFloat(driver.best_time).toFixed(2) + "s";
                    } else if (driver.fastestRun_s) {
                        bestTimeDisplay = parseFloat(driver.fastestRun_s).toFixed(2) + "s";
                    }

                    historyCardsHTML += `
                        <div class="driver-row" style="display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; margin-bottom: 10px; background: rgba(255,255,255,0.03); border-radius: 6px; border-left: 3px solid #007bff;">
                            
                            <!-- Event Info & Identity -->
                            <div style="display: flex; flex-direction: column; width: 35%; min-width: 220px;">
                                <div style="color: #007bff; text-transform: uppercase; font-size: 0.75rem; font-weight: 700; margin-bottom: 4px;">${formattedEventName} [${eventId}]</div>
                                <div style="line-height: 1.3;">
                                    <div style="font-size: 1.05rem; font-weight: 700; color: #fff;">${driver.name || driver.Driver} <span style="color: #007bff; font-size: 0.9rem;">${carNumber}</span></div>
                                    <div style="font-size: 0.8rem; color: var(--text-muted);">${driver.vehicle || driver.Vehicle || 'Race Machine'} ${clubName} — <em>${driver.class || driver.Class || 'No Class'}</em></div>
                                </div>
                            </div>

                            <!-- Run Sequence -->
                            <div class="runs-container" style="display: flex; gap: 6px; flex-grow: 1; justify-content: center; overflow-x: auto;">
                                ${renderRunCard(runsArray[0], splitsArray[0], bestFlags[0])}
                                ${renderRunCard(runsArray[1], splitsArray[1], bestFlags[1])}
                                ${renderRunCard(runsArray[2], splitsArray[2], bestFlags[2])}
                                ${renderRunCard(runsArray[3], splitsArray[3], bestFlags[3])}
                                ${renderRunCard(runsArray[4], splitsArray[4], bestFlags[4])}
                                ${renderRunCard(runsArray[5], splitsArray[5], bestFlags[5])}
                            </div>

                            <!-- Historical Time & Result -->
                            <div style="display: flex; align-items: center; justify-content: flex-end; gap: 20px; width: 25%; min-width: 180px;">
                                <div style="text-align: right; line-height: 1.3;">
                                    <div style="font-size: 0.8rem; font-weight: 700; color: #fff;">Class: ${classPos} <span style="font-weight: 400; color: var(--text-muted);">${gapClass}</span></div>
                                </div>
                                <div style="text-align: right; min-width: 80px;">
                                    <div style="font-size: 1.3rem; font-weight: 800; color: #007bff; font-family: monospace;">${bestTimeDisplay}</div>
                                </div>
                            </div>

                        </div>
                    `;
                }
            });
        });

        if (matchCount === 0) {
            historySearchResults.innerHTML = `<div style='text-align:center; color:var(--text-muted); padding:30px;'>No archived timing records found for "${rawInput}".</div>`;
        } else {
            historySearchResults.innerHTML = historyCardsHTML;
        }

    } catch (err) {
        console.error("Historical search failed: ", err);
        historySearchResults.innerHTML = "<div style='color:red; text-align:center; padding: 20px;'>Search error. Check console logs.</div>";
    }
}

// --- 5. LIFECYCLE EVENT LISTENERS ---
document.addEventListener("DOMContentLoaded", () => {
    loadDropdown();
    
    // Check if a ?date= URL param is passed initially
    const urlParams = new URLSearchParams(window.location.search);
    const dateParam = urlParams.get("date") || urlParams.get("event");
    if (dateParam && eventSelect) {
        eventSelect.value = dateParam;
        loadResults(dateParam);
    }
    
    // Dropdown change displays targeted event records
    if (eventSelect) {
        eventSelect.addEventListener("change", (e) => {
            loadResults(e.target.value);
        });
    }

    // Dedicated Track Records toggle selector execution
    if (recordsToggleBtn) {
        recordsToggleBtn.addEventListener("click", loadTrackRecords);
    }

    // Global historical trigger inputs
    if (globalSearchBtn && globalSearchInput) {
        globalSearchBtn.addEventListener("click", searchDriverHistory);
        globalSearchInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") searchDriverHistory();
        });
    }
});