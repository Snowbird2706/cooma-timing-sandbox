let simulationRunning = false;

const activeRunDoc = db.collection("live_event").doc("active_run");

const MOCK_DRIVERS = [
  {
    car_number: "180",
    driver_name: "Nick Besestri",
    vehicle: "Peugeot 206 GTi180",
    class_name: "Type 3 / 1601-2000cc",
    club: "Cooma Car Club",
    previous_best: 48.50,
    split1: 21.12,
    split_is_pb: true,
    split_is_ftd: false,
    speed_kmh: 136.4,
    finish: 47.92,
    finish_is_pb: true,
    finish_is_ftd: false
  },
  {
    car_number: "42",
    driver_name: "Sarah Jenkins",
    vehicle: "Mitsubishi Lancer Evo VI",
    class_name: "Type 5 / AWD",
    club: "Monaro Auto Club",
    previous_best: 44.10,
    split1: 19.85,
    split_is_pb: false,
    split_is_ftd: true,
    speed_kmh: 154.2,
    finish: 43.20,
    finish_is_pb: false,
    finish_is_ftd: true
  }
];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function simulateFullRun(driver) {
  if (!simulationRunning) return;

  await activeRunDoc.set({
    car_number: driver.car_number,
    driver_name: driver.driver_name,
    vehicle: driver.vehicle,
    class_name: driver.class_name,
    club: driver.club,
    previous_best: driver.previous_best,
    split_1: null,
    is_pb_split1: false,
    is_ftd_split1: false,
    speed_trap_kmh: null,
    finish_time: null,
    is_pb_finish: false,
    is_ftd_finish: false,
    updated_at: firebase.firestore.FieldValue.serverTimestamp()
  });

  await delay(3000);
  if (!simulationRunning) return;

  await activeRunDoc.update({
    split_1: driver.split1,
    is_pb_split1: driver.split_is_pb,
    is_ftd_split1: driver.split_is_ftd,
    updated_at: firebase.firestore.FieldValue.serverTimestamp()
  });

  await delay(2500);
  if (!simulationRunning) return;

  await activeRunDoc.update({
    speed_trap_kmh: driver.speed_kmh,
    updated_at: firebase.firestore.FieldValue.serverTimestamp()
  });

  await delay(2500);
  if (!simulationRunning) return;

  await activeRunDoc.update({
    finish_time: driver.finish,
    is_pb_finish: driver.finish_is_pb,
    is_ftd_finish: driver.finish_is_ftd,
    updated_at: firebase.firestore.FieldValue.serverTimestamp()
  });
}

window.startLiveSimulation = async function() {
  if (simulationRunning) return;
  simulationRunning = true;
  console.log("▶️ Live Simulation Started");
  
  let index = 0;
  while (simulationRunning) {
    await simulateFullRun(MOCK_DRIVERS[index]);
    await delay(5000);
    index = (index + 1) % MOCK_DRIVERS.length;
  }
};

window.stopLiveSimulation = function() {
  simulationRunning = false;
  console.log("⏹️ Live Simulation Stopped");
};