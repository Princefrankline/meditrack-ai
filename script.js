const URL = "./model/";

let model, webcam;
let liveTools = {};

let currentDetected = null; // camera sees now
let activeTool = null;      // START pannina tool (LOCK)
let lastSearchedTool = null;

// stability
let lastPrediction = null;
let stableCount = 0;
const STABLE_THRESHOLD = 3;

// ---------- CAMERA ----------
async function startCamera() {
  model = await tmImage.load(
    URL + "model.json",
    URL + "metadata.json"
  );

  webcam = new tmImage.Webcam(300, 220, true);
  await webcam.setup();
  await webcam.play();

  document.getElementById("webcam-container").innerHTML = "";
  document.getElementById("webcam-container").appendChild(webcam.canvas);

  window.requestAnimationFrame(loop);
}

async function loop() {
  webcam.update();
  await predict();
  window.requestAnimationFrame(loop);
}

// ---------- AI DETECTION ----------
async function predict() {
  const prediction = await model.predict(webcam.canvas);

  let best = prediction[0];
  for (let i = 1; i < prediction.length; i++) {
    if (prediction[i].probability > best.probability) {
      best = prediction[i];
    }
  }

  if (best.probability < 0.85) {
    processPrediction("EMPTY");
    return;
  }

  processPrediction(best.className.toUpperCase());
}

// ---------- STABILITY ----------
function processPrediction(label) {
  if (label === lastPrediction) stableCount++;
  else {
    lastPrediction = label;
    stableCount = 1;
  }

  if (stableCount < STABLE_THRESHOLD) return;

  if (label === "EMPTY") showEmpty();
  else showTool(label);
}

// ---------- SHOW TOOL ----------
function showTool(tool) {
  currentDetected = tool;

  document.getElementById("equipment").innerText = tool;
  document.getElementById("loc").innerText =
    document.getElementById("location").value;

  if (!liveTools[tool]) {
    liveTools[tool] = {
      location: document.getElementById("location").value,
      sterilizeExpiry: null,
      inUse: false
    };
  }

  if (lastSearchedTool === tool) {
    document.getElementById("searchResult").innerText =
      `✅ ${tool} is in ${liveTools[tool].location}`;
  }
}

// ---------- EMPTY ----------
function showEmpty() {
  currentDetected = null;

  document.getElementById("equipment").innerText = "EMPTY";
  document.getElementById("loc").innerText = "---";

  if (activeTool) {
    document.getElementById("status").innerText = "IN USE";
  } else {
    document.getElementById("status").innerText = "---";
  }

  if (lastSearchedTool) {
    document.getElementById("searchResult").innerText =
      `❌ ${lastSearchedTool} not found in current camera`;
  }
}

// ---------- START ----------
function markInUse() {
  if (!currentDetected) {
    alert("No tool detected to START");
    return;
  }

  activeTool = currentDetected;
  liveTools[activeTool].inUse = true;

  document.getElementById("status").innerText = "IN USE";
}

// ---------- FINISH ----------
function markFinish() {
  if (!activeTool) {
    alert("START not performed");
    return;
  }

  if (currentDetected === activeTool) {
    liveTools[activeTool].inUse = false;
    document.getElementById("status").innerText = "AVAILABLE";
  } else {
    alert(`🚨 ${activeTool} NOT RETURNED`);
  }

  activeTool = null;
}

// ---------- STERILIZATION ----------
function sterilizeTool() {
  const tool = currentDetected || activeTool;

  if (!tool) {
    alert("No tool available to sterilize");
    return;
  }

  const days = Number(document.getElementById("sterDays").value || 0);
  const hours = Number(document.getElementById("sterHours").value || 0);
  const duration = (days * 24 + hours) * 60 * 60 * 1000;

  liveTools[tool].sterilizeExpiry = Date.now() + duration;

  alert(`🧼 ${tool} sterilized`);

  setTimeout(() => {
    alert(`⚠️ Sterilization expired for ${tool}`);
  }, duration);
}

// ---------- SEARCH ----------
function searchTool() {
  const name = document
    .getElementById("searchTool")
    .value
    .trim()
    .toUpperCase();

  if (!name) {
    document.getElementById("searchResult").innerText = "Enter tool name";
    lastSearchedTool = null;
    return;
  }

  lastSearchedTool = name;

  if (!liveTools[name]) {
    document.getElementById("searchResult").innerText =
      `❌ ${name} not found in current camera`;
    return;
  }

  document.getElementById("searchResult").innerText =
    `✅ ${name} is in ${liveTools[name].location}`;
}
