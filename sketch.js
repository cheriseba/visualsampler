/*---------------------------------------------------------------------------------
VARIABLEN
---------------------------------------------------------------------------------*/
let START = false;
let SOUND_START = false;

let video;
const videoW = 640;
const videoH = 480;

let handpose;
let hands = [];
let state = 0;

let numCols = 4;
let numRows = 3;
const ROW_HEIGHT_WEIGHTS = [0.25, 0.5, 0.25];

let instruments;
let currentPatternIndex = 0;

let isHandOpen = false;
const DISTANCE_THRESHOLD = 50;

const instrumentNames = [
  "Kick",
  "Kick Drop",
  "Tom",
  "Snare",
  "Lead",
  "",
  "",
  "Alle Geräusche Stoppen",
  "Closed HiHat",
  "Open HiHat",
  "Bongo",
  "Fill",
];

const RED = [0, 0, 0, 0];
const GREEN = [0, 255, 0, 77];

const backgroundColors = Array(numCols * numRows).fill(RED);

let actionBlocked = Array(numCols * numRows).fill(false);

let filter;

let visualStates = createInitialVisualStates();
let sessionActive = false;
let sessionVersion = 0;
let cameraStream;
let detectingHands = false;
let handModelReady = false;
let awaitingAudio = false;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function samplerStatus(message, error = false) {
  const status = document.getElementById("sampler-status");
  status.textContent = message;
  status.dataset.error = String(error);
}

function cameraPrompt(message) {
  document.getElementById("sampler-permission").textContent = message;
}

function createInitialVisualStates() {
  return {
    kick: { active: false, intensity: 0 },
    kickDrop: { active: false, intensity: 0 },
    tom: { active: false, intensity: 0 },
    snare: { active: false, intensity: 0 },
    lead: { active: false, intensity: 0 },
    closedHat: { active: false, intensity: 0 },
    openHat: { active: false, intensity: 0 },
    bongo: { active: false, intensity: 0 },
    fill: { active: false, intensity: 0 },
  };
}

function setInstrumentVisualActive(key, isActive) {
  if (visualStates[key]) {
    visualStates[key].active = isActive;
  }
}

function setAllVisualsInactive() {
  Object.keys(visualStates).forEach((key) => {
    visualStates[key].active = false;
  });
}

function getBeatTime() {
  if (Tone && Tone.Transport) {
    return Tone.Transport.seconds * (Tone.Transport.bpm.value / 60);
  }

  return millis() / 500;
}

function updateVisualStates() {
  Object.values(visualStates).forEach((stateEntry) => {
    const targetIntensity = stateEntry.active ? 1 : 0;
    const smoothFactor = stateEntry.active ? 0.2 : 0.08;
    stateEntry.intensity = lerp(stateEntry.intensity, targetIntensity, smoothFactor);
  });
}

function drawInstrumentAnimations() {
  updateVisualStates();
  window.drawSamplerVisuals(drawingContext, visualStates, getBeatTime(), videoW, videoH, reducedMotion.matches);
}

async function unlockAudio() {
  const version = sessionVersion;
  if (START && Tone.getContext().state === "running") {
    return true;
  }
  START = false;

  try {
    await Tone.start();
    if (version !== sessionVersion) return false;
    START = true;
    console.log("Audio aktiviert.");
    return true;
  } catch (error) {
    START = false;
    console.error("Audio konnte nicht gestartet werden:", error);
    throw error;
  }
}

/*---------------------------------------------------------------------------------
STANDARTS
---------------------------------------------------------------------------------*/

//Vorladens
function preload() {
  ml5.setBackend("webgl");
  handpose = ml5.handPose({
    flipHorizontal: true,
    maxHands: 4,
  }, () => {
    handModelReady = true;
    document.getElementById("sampler-camera").disabled = false;
    samplerStatus("Bereit. Kamera + Ton starten oder ohne Kamera spielen.");
  });
}

//Ergebnisse Handposition
function gotHands(results) {
  hands = results;
}

//Initialisierung
function setup() {
  const stage = document.getElementById("sampler-stage");
  createCanvas(stage.clientWidth, stage.clientHeight).parent(stage);
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  rectMode(CENTER);
  document.getElementById("sampler-demo").disabled = false;
  document.getElementById("sampler-camera").addEventListener("click", () => { void startSampler(true); });
  document.getElementById("sampler-demo").addEventListener("click", () => { void startSampler(false); });
  const pads = document.getElementById("sampler-pads");
  instrumentNames.forEach((name, index) => {
    if (!name) return;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.dataset.instrument = index;
    button.disabled = true;
    if (index !== 7) button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      if (backgroundColors[index] === GREEN || index === 7) handleStopInstrument(index);
      else if (actionBlocked[index]) samplerStatus("Nach dem Stoppen kurz warten, bevor derselbe Klang wieder startet.");
      else handleStartInstrument(index);
      updateSamplerPads();
    });
    pads.append(button);
  });
  noLoop();
  new ResizeObserver(windowResized).observe(stage);
  if (document.documentElement.classList.contains("portfolio") && !document.hidden) void startSampler(true);
}

async function startSampler(useCamera) {
  if (awaitingAudio) {
    try {
      await unlockAudio();
    } catch (error) {
      console.error("Audiofreigabe fehlgeschlagen:", error);
      samplerStatus("Ton konnte nicht freigegeben werden. Bitte erneut klicken.", true);
    }
    return;
  }
  const version = ++sessionVersion;
  const startButtons = [...document.querySelectorAll("#sampler-start button")];
  startButtons.forEach((button) => { button.disabled = true; });
  samplerStatus(useCamera ? "Kamera wird angefragt …" : "Klänge werden geladen …");
  try {
    const cameraReady = useCamera
      ? navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: videoW, height: videoH } }).then((stream) => {
        if (version !== sessionVersion) { stream.getTracks().forEach((track) => track.stop()); return; }
        cameraStream = stream;
        if (!START) cameraPrompt("Zum Spielen klicken");
      })
      : Promise.resolve();
    awaitingAudio = true;
    document.getElementById("sampler-camera").disabled = false;
    await Promise.all([unlockAudio(), cameraReady]);
    if (version !== sessionVersion) return;
    awaitingAudio = false;
    startButtons.forEach((button) => { button.disabled = true; });
    cameraPrompt("Klänge werden geladen …");
    if (!instruments) setupInstruments();
    await Tone.loaded();
    if (version !== sessionVersion) return;
    if (useCamera) {
      video = createVideo([]);
      video.size(videoW, videoH);
      video.elt.muted = true;
      video.elt.playsInline = true;
      video.elt.srcObject = cameraStream;
      video.hide();
      await video.elt.play();
      if (version !== sessionVersion) return;
      handpose.detectStart(video, gotHands);
      detectingHands = true;
    }
    sessionActive = true;
    Tone.Destination.mute = false;
    Tone.Transport.start();
    document.getElementById("sampler-start").hidden = true;
    document.querySelectorAll("[data-instrument]").forEach((button) => { button.disabled = false; });
    samplerStatus(useCamera ? "2 offene Hände: an · 1 Faust: aus · im selben Klangfeld." : "Ohne Kamera: Klangbuttons unten öffnen und Loops kombinieren.");
    loop();
  } catch (error) {
    if (version !== sessionVersion) return;
    stopSampler();
    console.error("Visualsampler konnte nicht starten:", error);
    samplerStatus(useCamera
      ? "Kamera, Audio oder Samples nicht verfügbar. Berechtigung prüfen und erneut versuchen."
      : "Audio oder Samples konnten nicht geladen werden. Bitte erneut versuchen.", true);
  } finally {
    if (version === sessionVersion) {
      awaitingAudio = false;
      document.getElementById("sampler-demo").disabled = false;
      document.getElementById("sampler-camera").disabled = !handModelReady;
    }
  }
}

function updateSamplerPads() {
  document.querySelectorAll("[data-instrument][aria-pressed]").forEach((button) => {
    button.setAttribute("aria-pressed", String(backgroundColors[Number(button.dataset.instrument)] === GREEN));
  });
}

function stopSampler() {
  sessionVersion++;
  awaitingAudio = false;
  sessionActive = false;
  hands = [];
  if (detectingHands) handpose.detectStop();
  detectingHands = false;
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  video?.remove();
  video = null;
  if (instruments) stopAllInstruments();
  Tone.Destination.mute = true;
  Tone.Transport.stop();
  noLoop();
  document.getElementById("sampler-start").hidden = false;
  document.getElementById("sampler-demo").disabled = false;
  document.getElementById("sampler-camera").disabled = !handModelReady;
  cameraPrompt("Kamera freigeben, um zu spielen");
  document.querySelectorAll("[data-instrument]").forEach((button) => { button.disabled = true; });
  updateSamplerPads();
  samplerStatus("Pausiert. Kamera und Ton sind aus. Zum Weiterspielen neu starten.");
}

window.addEventListener("pagehide", stopSampler);
document.addEventListener("visibilitychange", () => { if (document.hidden) stopSampler(); });
window.addEventListener("error", () => samplerStatus("Das Programm konnte nicht vollständig geladen werden. Bitte neu laden.", true));
window.addEventListener("unhandledrejection", () => samplerStatus("Ein benötigter Dienst ist nicht verfügbar. Bitte neu laden.", true));

//Hauptschleife
function draw() {
  background(8, 11, 27);
  scale(width / videoW, height / videoH);
  if (video && sessionActive) {
    push();
    translate(videoW, 0);
    scale(-1, 1);
    tint(255, 55);
    image(video, 0, 0, videoW, videoH);
    noTint();
    pop();
  }
  if (!sessionActive) return;
  drawHands();
  drawInstrumentAnimations();
  drawGrid();

  if (!START) {
    fill(0, 0, 0, 170);
    rect(videoW / 2, 30, videoW * 0.8, 40);
    fill(255);
    text(
      "Hinweis: Audio braucht im Browser 1x Klick/Touch.",
      videoW / 2,
      30
    );
  }
}

// Startet Tone.js, wenn die Maus gedrückt wird
function mousePressed() {
  if (sessionActive) void unlockAudio();
}

function touchStarted() {
  if (sessionActive) void unlockAudio();
}

//Leinwandgröße
function windowResized() {
  const stage = document.getElementById("sampler-stage");
  resizeCanvas(stage.clientWidth, stage.clientHeight);
}

function getRowBoundaries() {
  const boundaries = [0];
  let accumulated = 0;

  ROW_HEIGHT_WEIGHTS.forEach((weight) => {
    accumulated += weight * videoH;
    boundaries.push(accumulated);
  });

  boundaries[boundaries.length - 1] = videoH;
  return boundaries;
}

function getRowIndexFromY(y) {
  const boundaries = getRowBoundaries();

  for (let row = 0; row < numRows; row++) {
    if (y >= boundaries[row] && y < boundaries[row + 1]) {
      return row;
    }
  }

  return numRows - 1;
}

/*---------------------------------------------------------------------------------
HAUPTTEIL
---------------------------------------------------------------------------------*/

//echte Hauptschleife
function drawHands() {
  const colWidth = videoW / numCols;

  const openHandsInfo = hands.map((hand) => {
    const { kp9, kp16, kp20 } = getKeyPoints(hand);

    fill(0, 255, 0);
    noStroke();
    ellipse(kp9.x, kp9.y, 10, 10);

    const colIndex = Math.floor(constrain(kp9.x / colWidth, 0, numCols - 1));
    const rowIndex = getRowIndexFromY(kp9.y);
    const boxIndex = colIndex + rowIndex * numCols;

    const isHandOpen = kp16.y < kp9.y;

    return { boxIndex, isHandOpen, kp20 };
  });

  let handsInBoxOpenHandCount = Array(numCols * numRows).fill(0);
  let handsInBoxClosedHandCount = Array(numCols * numRows).fill(0);

  openHandsInfo.forEach((info) => {
    if (info.isHandOpen) {
      handsInBoxOpenHandCount[info.boxIndex]++;
    } else {
      handsInBoxClosedHandCount[info.boxIndex]++;
    }
  });

  handsInBoxOpenHandCount.forEach((openCount, index) => {
    const pair = openHandsInfo.filter((info) => info.boxIndex === index && info.isHandOpen);
    if (handsInBoxClosedHandCount[index] >= 1) {
      handleStopInstrument(index);
    } else if (openCount === 2 && calculateDistance(pair[0].kp20, pair[1].kp20) > DISTANCE_THRESHOLD) {
      handleStartInstrument(index);
    }
  });
}

function calculateDistance(point1, point2) {
  return Math.sqrt(
    Math.pow(point1.x - point2.x, 2) + Math.pow(point1.y - point2.y, 2)
  );
}

//Anzeigen der Keypoints
function showKeypoints(keypoints) {
  keypoints.forEach((keypoint, index) => {
    fill(255);
    noStroke();
    text(index, keypoint.x, keypoint.y);
  });
}

//Extrahiert spezifische Keypoints einer Hand
function getKeyPoints(hand) {
  const kp1 = hand.keypoints[1];
  const kp2 = hand.keypoints[2];
  const kp3 = hand.keypoints[3];
  const kp4 = hand.keypoints[4];
  const kp5 = hand.keypoints[5];
  const kp6 = hand.keypoints[6];
  const kp7 = hand.keypoints[7];
  const kp8 = hand.keypoints[8];
  const kp9 = hand.keypoints[9];
  const kp10 = hand.keypoints[10];
  const kp11 = hand.keypoints[11];
  const kp12 = hand.keypoints[12];
  const kp13 = hand.keypoints[13];
  const kp14 = hand.keypoints[14];
  const kp15 = hand.keypoints[15];
  const kp16 = hand.keypoints[16];
  const kp17 = hand.keypoints[17];
  const kp18 = hand.keypoints[18];
  const kp19 = hand.keypoints[19];
  const kp20 = hand.keypoints[20];
  return {
    kp1,
    kp2,
    kp3,
    kp4,
    kp5,
    kp6,
    kp7,
    kp8,
    kp9,
    kp10,
    kp11,
    kp12,
    kp13,
    kp14,
    kp15,
    kp16,
    kp17,
    kp18,
    kp19,
    kp20,
  };
}

//Grid zeichnen
function drawGrid() {
  const colWidth = videoW / numCols;
  const rowBoundaries = getRowBoundaries();

  stroke(255, 255, 255, 77); // Farbe der Linien
  strokeWeight(2); // Dicke der Linien
  drawingContext.setLineDash([8, 8]);

  // Vertikale Linien zeichnen
  for (let i = 1; i < numCols; i++) {
    const x = i * colWidth;

    if (i === 2) {
      line(x, 0, x, rowBoundaries[1]);
      line(x, rowBoundaries[2], x, videoH);
    } else {
      line(x, 0, x, videoH);
    }
  }

  // Horizontale Linien zeichnen
  for (let j = 1; j < numRows; j++) {
    line(0, rowBoundaries[j], videoW, rowBoundaries[j]);
  }

  drawingContext.setLineDash([]);

  for (let j = 0; j < numRows; j++) {
    const rowTop = rowBoundaries[j];
    const rowBottom = rowBoundaries[j + 1];
    const rowHeight = rowBottom - rowTop;

    for (let i = 0; i < numCols; i++) {
      const index = i + j * numCols;
      const centerX = i * colWidth + colWidth / 2;
      const centerY = rowTop + rowHeight / 2;

      fill(backgroundColors[index]);
      noStroke();
      rect(centerX, centerY, colWidth, rowHeight);

      textAlign(CENTER, CENTER);
      fill(getAdaptiveTextColor(backgroundColors[index]));
      textSize(16); // Größe des Textes
      textLeading(18);
      text(formatInstrumentLabel(instrumentNames[index]), centerX, centerY);
    }
  }
}

function getAdaptiveTextColor(backgroundColor) {
  const [redValue, greenValue, blueValue, alphaValue = 255] = backgroundColor;

  if (alphaValue < 40) {
    return 255;
  }

  const luminance =
    0.2126 * redValue + 0.7152 * greenValue + 0.0722 * blueValue;

  return luminance > 140 ? 0 : 255;
}

function formatInstrumentLabel(name) {
  const upperName = name.toUpperCase();
  const words = upperName.split(" ");

  if (words.length >= 2) {
    return words.join("\n");
  }

  return upperName;
}

/*---------------------------------------------------------------------------------
GESTEN
---------------------------------------------------------------------------------*/

//Ausführung Start und Stop der Instrumente
function handleInstrument(instrumentParts, action) {
  // Startet das Instrument
  if (
    action === "start" &&
    instrumentParts[currentPatternIndex].state !== "started"
  ) {
    const stepDuration = Tone.Time("16n").toSeconds();
    const nextStep = (Math.floor(Tone.Transport.seconds / stepDuration) + 1) * stepDuration;
    instrumentParts[currentPatternIndex].start(nextStep);
  }

  // Stoppt das Instrument
  if (
    action === "stop" &&
    instrumentParts[currentPatternIndex].state === "started"
  ) {
    instrumentParts[currentPatternIndex].stop();
  }
}

//herausfinden was gestartet werden soll
function handleStartInstrument(index) {
  if (!sessionActive) return;
  if (actionBlocked[index]) {
    console.log(`Aktion für Feld ${index} derzeit blockiert.`);
    return;
  }

  if (index !== 5 && index !== 6) {
    backgroundColors[index] = GREEN;
  }

  switch (index) {
    case 0:
      if (instruments.kickParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.kickParts, "start");
      }
      setInstrumentVisualActive("kick", true);
      break;
    case 1:
      if (instruments.kickDropParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.kickDropParts, "start");
      }
      setInstrumentVisualActive("kickDrop", true);
      break;
    case 2:
      if (instruments.TomParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.TomParts, "start");
      }
      setInstrumentVisualActive("tom", true);
      break;
    case 3:
      if (instruments.SnareParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.SnareParts, "start");
      }
      setInstrumentVisualActive("snare", true);
      break;
    case 4:
      if (instruments.LeadParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.LeadParts, "start");
      }
      setInstrumentVisualActive("lead", true);
      break;
    case 7:
      stopAllInstruments();
      setAllVisualsInactive();
      temporarilyBlockActions(index, 2000);
      break;
    case 8:
      if (instruments.ClosedHatParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.ClosedHatParts, "start");
      }
      setInstrumentVisualActive("closedHat", true);
      break;
    case 9:
      if (instruments.OpenHatParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.OpenHatParts, "start");
      }
      setInstrumentVisualActive("openHat", true);
      break;
    case 10:
      if (instruments.BongoParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.BongoParts, "start");
      }
      setInstrumentVisualActive("bongo", true);
      break;
    case 11:
      if (instruments.FillParts[currentPatternIndex].state !== "started") {
        handleInstrument(instruments.FillParts, "start");
      }
      setInstrumentVisualActive("fill", true);
      break;
    default:
      break;
  }
  updateSamplerPads();
}

// //herausfinden was gestoppt werden soll
function handleStopInstrument(index) {
  if (!sessionActive) return;
  if (index !== 7 && backgroundColors[index] !== GREEN) return;
  backgroundColors[index] = RED;

  temporarilyBlockActions(index, 2000);

  switch (index) {
    case 0:
      if (instruments.kickParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.kickParts, "stop");
      }
      setInstrumentVisualActive("kick", false);
      break;
    case 1:
      if (instruments.kickDropParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.kickDropParts, "stop");
      }
      setInstrumentVisualActive("kickDrop", false);
      break;
    case 2:
      if (instruments.TomParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.TomParts, "stop");
      }
      setInstrumentVisualActive("tom", false);
      break;
    case 3:
      if (instruments.SnareParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.SnareParts, "stop");
      }
      setInstrumentVisualActive("snare", false);
      break;
    case 4:
      if (instruments.LeadParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.LeadParts, "stop");
      }
      setInstrumentVisualActive("lead", false);
      break;
    case 7:
      stopAllInstruments();
      setAllVisualsInactive();
      break;
    case 8:
      if (instruments.ClosedHatParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.ClosedHatParts, "stop");
      }
      setInstrumentVisualActive("closedHat", false);
      break;
    case 9:
      if (instruments.OpenHatParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.OpenHatParts, "stop");
      }
      setInstrumentVisualActive("openHat", false);
      break;
    case 10:
      if (instruments.BongoParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.BongoParts, "stop");
      }
      setInstrumentVisualActive("bongo", false);
      break;
    case 11:
      if (instruments.FillParts[currentPatternIndex].state === "started") {
        handleInstrument(instruments.FillParts, "stop");
      }
      setInstrumentVisualActive("fill", false);
      break;
    default:
      break;
  }
  updateSamplerPads();
}

/*
// Wechselt das Rhythmusmuster, wenn O-Symbol erkannt
function handlePatternSwitch(index,oSymbolFormed) {
  if (index === 0) {
    console.log("O-Geste erkannt - Wechsel zu nächstem Pattern");

    if (instruments.kickParts[currentPatternIndex].state === "started") {
      instruments.kickParts[currentPatternIndex].stop();
    }

    currentPatternIndex =
      (currentPatternIndex + 1) % instruments.kickParts.length;
    instruments.kickParts[currentPatternIndex].start(0);

    oDetectedPreviously = true;
  }

  if (!oSymbolFormed) {
    oDetectedPreviously = false;
  }

}
*/

/*---------------------------------------------------------------------------------
INSTRUMENTE
---------------------------------------------------------------------------------*/

// Basis Initialisiert die Instrumente
function setupInstruments() {
  Tone.Transport.bpm.value = 120;

  instruments = {
    kickParts: setupKickInstruments(),
    kickDropParts: setupKickDropInstruments(),
    TomParts: setupTomInstruments(),
    SnareParts: setupSnareInstruments(),
    ClosedHatParts: setupClosedHatInstruments(),
    OpenHatParts: setupOpenHatInstruments(),
    BongoParts: setupBongoInstruments(),
    LeadParts: setupLeadInstruments(),
    FillParts: setupFillInstruments(),
  };

  // Verbinde alle Instrumente mit dem Filter
  for (let instrumentList of Object.values(instruments)) {
    for (let instrument of instrumentList) {
      instrument.destination = filter;
    }
  }

  console.log("Sound setup complete. BPM:", Tone.Transport.bpm.value);
}

//Kick Muster
function playSample(player, time, ...playback) {
  // Handerkennung kann den Hauptthread blockieren: verpasste Ticks nicht geballt nachholen.
  if (time > Tone.immediate()) player.start(time, ...playback);
}

function setupKickInstruments() {
  // Verwende Tone.Player mit Envelopes
  let Kick = new Tone.Player({
    url: "samples/Kick.wav",
    fadeIn: 0.01, // sanfter Einblendeffekt
    fadeOut: 0.01, // sanfter Ausblendeffekt
  }).toDestination();

  let Bass = new Tone.Player({
    url: "samples/bass_3.wav",
    fadeIn: 0.01, // sanfter Einblendeffekt
    fadeOut: 0.01, // sanfter Ausblendeffekt
  }).toDestination();

  Kick.volume.value = -15;
  Bass.volume.value = -10;

  let KickParts = [];

  const KickPattern1Notes = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  const BassPattern1Notes = [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1];

  const KickPattern1 = new Tone.Loop((time) => {
    KickPattern1Notes.forEach((play, index) => {
      if (play === 1) {
        playSample(Kick, time + index * Tone.Time("16n"));
      }
    });

    BassPattern1Notes.forEach((play, index) => {
      if (play === 1) {
        playSample(Bass, time + index * Tone.Time("16n"));
      }
    });
  }, "1m"); // Wiederholungsrate

  KickParts.push(KickPattern1);

  return KickParts;
}

//Kick Übergang Muster
function setupKickDropInstruments() {
  let kickDrop = new Tone.Player("samples/Kick.wav").toDestination();

  kickDrop.volume.value = -15;
  let kickDropParts = [];

  const kickDropPattern1 = new Tone.Loop((time) => {
    playSample(kickDrop, time);
  }, "8n");

  kickDropParts.push(kickDropPattern1);

  return kickDropParts;
}

//Tom Muster
function setupTomInstruments() {
  let Tom = new Tone.Player({
    url: "samples/Tom.wav",
    fadeIn: 0.01, // sanfter Einblendeffekt
  }).toDestination();

  Tom.volume.value = -13;
  let TomParts = [];

  // Definiere das gewünschte Muster in einem Array
  const TomPattern1Notes = [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1]; // Array der Länge 8 (jede Position repräsentiert eine 16tel-Note)

  // Muster für das Tom-Instrument erstellen
  const TomPattern1 = new Tone.Loop((time) => {
    TomPattern1Notes.forEach((play, index) => {
      if (play === 1) {
        playSample(Tom, time + index * Tone.Time("16n"));
      }
    });
  }, "1m"); // Wiederholungsrate

  TomParts.push(TomPattern1);

  return TomParts;
}

//Snare Muster
function setupSnareInstruments() {
  let Snare = new Tone.Player("samples/Clap.wav").toDestination();

  Snare.volume.value = -22;
  let SnareParts = [];

  const SnarePattern1 = new Tone.Loop((time) => {
    playSample(Snare, time);
  }, "2n");

  SnareParts.push(SnarePattern1);

  return SnareParts;
}

//Closed HiHat Muster
function setupClosedHatInstruments() {
  let ClosedHat = new Tone.Player("samples/Hat_closed.wav").toDestination();

  ClosedHat.volume.value = -20;
  let ClosedHatParts = [];

  const ClosedHatPattern1 = new Tone.Loop((time) => {
    playSample(ClosedHat, time);
  }, "16n");

  ClosedHatParts.push(ClosedHatPattern1);

  return ClosedHatParts;
}

//Open HiHat Muster
function setupOpenHatInstruments() {
  let OpenHat = new Tone.Player({
    url: "samples/Hat_open.wav",
    fadeIn: 0.01, // sanfter Einblendeffekt
  }).toDestination();

  OpenHat.volume.value = -20;
  let OpenHatParts = [];

  // Definiere das gewünschte Muster in einem Array
  const OpenHatPattern1Notes = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]; // Array der Länge 8 (jede Position repräsentiert eine 16tel-Note)
  // Muster für das Tom-Instrument erstellen
  const OpenHatPattern1 = new Tone.Loop((time) => {
    OpenHatPattern1Notes.forEach((play, index) => {
      if (play === 1) {
        playSample(OpenHat, time + index * Tone.Time("16n"));
      }
    });
  }, "1m"); // Wiederholungsrate

  OpenHatParts.push(OpenHatPattern1);

  return OpenHatParts;
}

//Bongo Muster
function setupBongoInstruments() {
  let Bongo = new Tone.Player("samples/bongo.wav").toDestination();

  Bongo.volume.value = -17;
  let BongoParts = [];

  const BongoPattern1 = new Tone.Loop((time) => {
    playSample(Bongo, time);
  }, "1n");

  BongoParts.push(BongoPattern1);

  return BongoParts;
}

//Lead Muster
function setupLeadInstruments() {
  // Erstelle einen Reverb-Effekt
  const reverb = new Tone.Reverb({
    decay: 2, // Längerer Nachhall in Sekunden
    preDelay: 0.01, // Verzögerung vor dem Einsetzen des Reverbs
    wet: 0.99, // Balance zwischen direktem und Effekt-Signal
  }).toDestination();

  // Lade das Lead-Sample und verbinde es mit dem Reverb
  let Lead = new Tone.Player("samples/lead_6.wav").connect(reverb);

  let LeadParts = [];

  const LeadPattern1 = new Tone.Loop((time) => {
    playSample(Lead, time, 0, Lead.buffer.duration); // Spiele das komplette Sample ab
  }, "4m"); // Überprüfe, ob 1m den gewünschten Effekt hat

  LeadParts.push(LeadPattern1);

  return LeadParts;
}

//Fill Muster
function setupFillInstruments() {
  let Fill = new Tone.Player("samples/fill.wav").toDestination();

  Fill.volume.value = -13;
  let FillParts = [];

  const FillPattern1 = new Tone.Loop((time) => {
    playSample(Fill, time);
  }, "1n");

  FillParts.push(FillPattern1);

  return FillParts;
}

/*---------------------------------------------------------------------------------
STOP
---------------------------------------------------------------------------------*/

//alles aus
function stopAllInstruments() {
  const allInstruments = [
    ...instruments.kickParts,
    ...instruments.kickDropParts,
    ...instruments.TomParts,
    ...instruments.SnareParts,
    ...instruments.ClosedHatParts,
    ...instruments.OpenHatParts,
    ...instruments.BongoParts,
    ...instruments.LeadParts,
    ...instruments.FillParts,
  ];

  allInstruments.forEach((instrument) => {
    if (instrument.state === "started") {
      instrument.stop();
    }
  });

  for (let i = 0; i < backgroundColors.length; i++) {
    backgroundColors[i] = RED; // Setze jede Farbe auf Rot
  }

  setAllVisualsInactive();
}

//Zeitverzögerung Neustart
function temporarilyBlockActions(index, duration) {
  actionBlocked[index] = true;
  setTimeout(() => {
    actionBlocked[index] = false;
  }, duration);
}
