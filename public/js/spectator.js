// Reference active_run document in Firestore
const activeRunRef = db.collection("live_event").doc("active_run");

// Real-time listener for active driver telemetry
activeRunRef.onSnapshot((doc) => {
  if (!doc.exists) {
    console.log("No active run document found.");
    return;
  }

  const data = doc.data();

  // 1. Update Driver Profile Info
  document.getElementById("car-number").textContent = data.car_number || "--";
  document.getElementById("driver-name").textContent = data.driver_name || "Driver On Track";
  document.getElementById("driver-vehicle").textContent = data.vehicle || "----";
  document.getElementById("driver-class").textContent = `CLASS: ${data.class_name || "--"}`;
  
  const clubElem = document.getElementById("driver-club");
  if (data.club) {
    clubElem.textContent = data.club;
    clubElem.style.display = "inline-block";
  } else {
    clubElem.style.display = "none";
  }

  document.getElementById("previous-best").textContent = data.previous_best ? formatTime(data.previous_best) : "--:--.--";

  // 2. Update Sector 1 / Split Time
  updateTelemetryCard({
    cardId: "card-split1",
    valueId: "split-1",
    badgeId: "badge-split1",
    timeValue: data.split_1,
    isPB: data.is_pb_split1,
    isFTD: data.is_ftd_split1,
    defaultStatus: "SECTOR 1"
  });

  // 3. Update Radar Speed Trap
  const speedElem = document.getElementById("radar-speed");
  if (data.speed_trap_kmh) {
    speedElem.textContent = parseFloat(data.speed_trap_kmh).toFixed(1);
  } else {
    speedElem.textContent = "---.-";
  }

  // 4. Update Finish Time
  updateTelemetryCard({
    cardId: "card-finish",
    valueId: "finish-time",
    badgeId: "badge-finish",
    timeValue: data.finish_time,
    isPB: data.is_pb_finish,
    isFTD: data.is_ftd_finish,
    defaultStatus: "RUN COMPLETE"
  });
}, (error) => {
  console.error("Error listening to active_run stream:", error);
});

// Helper function to handle color logic and formatting
function updateTelemetryCard({ cardId, valueId, badgeId, timeValue, isPB, isFTD, defaultStatus }) {
  const card = document.getElementById(cardId);
  const valueElem = document.getElementById(valueId);
  const badgeElem = document.getElementById(badgeId);

  // Reset classes
  card.classList.remove("is-pb", "is-ftd");

  if (timeValue) {
    valueElem.textContent = formatTime(timeValue);

    // Purple (FTD) takes highest priority, followed by Green (PB)
    if (isFTD) {
      card.classList.add("is-ftd");
      badgeElem.textContent = "🟣 DAY'S FASTEST (FTD)";
    } else if (isPB) {
      card.classList.add("is-pb");
      badgeElem.textContent = "🟢 PERSONAL BEST (PB)";
    } else {
      badgeElem.textContent = defaultStatus;
    }
  } else {
    valueElem.textContent = "--.--";
    badgeElem.textContent = "IN PROGRESS";
  }
}

// Format seconds into readable MM:SS.ss
function formatTime(val) {
  const num = parseFloat(val);
  if (isNaN(num)) return "--.--";
  
  if (num >= 60) {
    const mins = Math.floor(num / 60);
    const secs = (num % 60).toFixed(2);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return num.toFixed(2);
}