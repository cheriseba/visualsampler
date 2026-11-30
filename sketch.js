/*---------------------------------------------------------------------------------
VARIABLEN
---------------------------------------------------------------------------------*/
console.clear();

let START = false;
let SOUND_START = false;
let tutorialActive = true;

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
let realTwoHands = false;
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

  const centerX = video.width / 2;
  const centerY = video.height / 2;
  const beatTime = getBeatTime();

  push();
  translate(centerX, centerY);

  const kickIntensity = visualStates.kick.intensity;
  if (kickIntensity > 0.01) {
    const pulse = (sin(TWO_PI * beatTime) + 1) * 0.5;
    const size = 80 + 120 * pulse * kickIntensity;
    noStroke();
    fill(90, 255, 120, 80 * kickIntensity);
    ellipse(0, 0, size, size);
  }

  const kickDropIntensity = visualStates.kickDrop.intensity;
  if (kickDropIntensity > 0.01) {
    const pulse = (sin(TWO_PI * beatTime * 2) + 1) * 0.5;
    noStroke();
    fill(120, 220, 255, 60 * kickDropIntensity);
    ellipse(0, 30 + 20 * pulse, 220 + 120 * pulse, 70 + 20 * pulse);
  }

  const tomIntensity = visualStates.tom.intensity;
  if (tomIntensity > 0.01) {
    const pulse = (sin(TWO_PI * beatTime * 2) + 1) * 0.5;
    noFill();
    stroke(255, 180, 120, 120 * tomIntensity);
    strokeWeight(2);
    ellipse(0, 0, 120 + 80 * pulse, 120 + 80 * pulse);
    ellipse(0, 0, 180 + 80 * pulse, 180 + 80 * pulse);
  }

  const snareIntensity = visualStates.snare.intensity;
  if (snareIntensity > 0.01) {
    const burst = (sin(TWO_PI * beatTime * 4) + 1) * 0.5;
    stroke(255, 255, 255, 180 * snareIntensity * burst);
    strokeWeight(2);
    for (let i = 0; i < 10; i++) {
      const angle = (TWO_PI / 10) * i;
      const inner = 20;
      const outer = 80 + 30 * burst;
      line(cos(angle) * inner, sin(angle) * inner, cos(angle) * outer, sin(angle) * outer);
    }
  }

  const leadIntensity = visualStates.lead.intensity;
  if (leadIntensity > 0.01) {
    push();
    rotate(TWO_PI * beatTime * 0.2);
    noFill();
    stroke(170, 130, 255, 160 * leadIntensity);
    strokeWeight(3);
    beginShape();
    for (let i = 0; i < 6; i++) {
      const angle = (TWO_PI / 6) * i;
      vertex(cos(angle) * 110, sin(angle) * 110);
    }
    endShape(CLOSE);
    pop();
  }

  const closedHatIntensity = visualStates.closedHat.intensity;
  if (closedHatIntensity > 0.01) {
    const gate = sin(TWO_PI * beatTime * 4) > 0 ? 1 : 0.2;
    stroke(255, 240, 120, 160 * closedHatIntensity * gate);
    strokeWeight(2);
    noFill();
    arc(0, 0, 210, 210, -PI / 3, PI / 3);
  }

  const openHatIntensity = visualStates.openHat.intensity;
  if (openHatIntensity > 0.01) {
    const pulse = (sin(TWO_PI * beatTime) + 1) * 0.5;
    stroke(130, 240, 255, 140 * openHatIntensity);
    strokeWeight(2);
    noFill();
    arc(0, 0, 280 + 40 * pulse, 280 + 40 * pulse, PI * 0.7, PI * 1.3);
  }

  const bongoIntensity = visualStates.bongo.intensity;
  if (bongoIntensity > 0.01) {
    const leftOn = sin(TWO_PI * beatTime * 2) > 0 ? 1 : 0.4;
    const rightOn = leftOn === 1 ? 0.4 : 1;
    noStroke();
    fill(255, 170, 90, 140 * bongoIntensity * leftOn);
    ellipse(-90, 0, 45, 45);
    fill(255, 170, 90, 140 * bongoIntensity * rightOn);
    ellipse(90, 0, 45, 45);
  }

  const fillIntensity = visualStates.fill.intensity;
  if (fillIntensity > 0.01) {
    noStroke();
    fill(255, 120, 200, 160 * fillIntensity);
    for (let i = 0; i < 6; i++) {
      const angle = TWO_PI * beatTime * 0.8 + i * (TWO_PI / 6);
      const radius = 40 + i * 18;
      const size = 8 + i * 2;
      rectMode(CENTER);
      rect(cos(angle) * radius, sin(angle) * radius, size, size);
    }
  }

  pop();
}

async function unlockAudio() {
  if (START) {
    return true;
  }

  try {
    await Tone.start();
    START = true;
    console.log("Audio aktiviert.");
    return true;
  } catch (error) {
    START = false;
    return false;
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
  });
}

//Ergebnisse Handposition
function gotHands(results) {
  hands = results;
}

//Initialisierung
function setup() {
  createCanvas(windowWidth, windowHeight);

  video = createCapture(VIDEO, { flipped: true });
  video.size(videoW, videoH);
  video.hide();

  handpose.detectStart(video, gotHands);

  setupInstruments();

  unlockAudio();
}

//Hauptschleife
function draw() {
  background(0);
  scale(width / video.width, height / video.height);
  tint(255, 55);
  image(video, 0, 0, video.width, video.height);
  noTint();

  if (tutorialActive) {
    drawTutorialOverlay();
    return;
  }

  drawHands();
  drawInstrumentAnimations();
  drawGrid();

  if (!START) {
    fill(0, 0, 0, 170);
    rect(video.width / 2, 30, video.width * 0.8, 40);
    fill(255);
    text(
      "Hinweis: Audio braucht im Browser 1x Klick/Touch.",
      video.width / 2,
      30
    );
  }
}

function drawTutorialOverlay() {
  rectMode(CENTER);
  noStroke();
  fill(0, 0, 0, 180);
  rect(video.width / 2, video.height / 2, video.width, video.height);

  fill(255);
  textAlign(CENTER, CENTER);
  textSize(34);
  text("Tutorial", video.width / 2, video.height / 2 - 110);

  textSize(20);
  text(
    "2 offene Hände im selben Feld = Ton AN",
    video.width / 2,
    video.height / 2 - 30
  );
  text(
    "1 geschlossene Hand im Feld = Ton AUS",
    video.width / 2,
    video.height / 2 + 10
  );

  fill(0, 255, 255, 200);
  rect(video.width / 2, video.height / 2 + 90, video.width * 0.55, 48);
  fill(0);
  textSize(18);
  text("Klick hier zum Start", video.width / 2, video.height / 2 + 90);
}

// Startet Tone.js, wenn die Maus gedrückt wird
function mousePressed() {
  if (tutorialActive) {
    tutorialActive = false;
    unlockAudio();
    return;
  }

  unlockAudio();
}

function touchStarted() {
  if (tutorialActive) {
    tutorialActive = false;
    unlockAudio();
    return false;
  }

  unlockAudio();
  return false;
}

//Leinwandgröße
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function getRowBoundaries() {
  const boundaries = [0];
  let accumulated = 0;

  ROW_HEIGHT_WEIGHTS.forEach((weight) => {
    accumulated += weight * video.height;
    boundaries.push(accumulated);
  });

  boundaries[boundaries.length - 1] = video.height;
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
  const colWidth = video.width / numCols;
  realTwoHands = false;

  let openHandsInfo = hands.map((hand, i) => {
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

  // Array zur Speicherung von kp20-Punkten aller Hände
  let kp20Points = openHandsInfo.map((info) => info.kp20);

  // Paare von kp20-Punkten vergleichen, euklidische Distanz verwenden
  for (let i = 0; i < kp20Points.length; i++) {
    for (let j = i + 1; j < kp20Points.length; j++) {
      const kp20_1 = kp20Points[i];
      const kp20_2 = kp20Points[j];

      // Verwende die euklidische Distanz der kp20-Punkte
      const distance = calculateDistance(kp20_1, kp20_2);

      if (distance > DISTANCE_THRESHOLD) {
        console.log(
          `Hand ${i + 1} und Hand ${
            j + 1
          } sind weit genug voneinander entfernt.`
        );
        // Logik für ausreichend Entfernung
        realTwoHands = true;
      } else {
        console.log(`Hand ${i + 1} und Hand ${j + 1} sind zu nah beieinander.`);
        // Logik für zu geringe Entfernung
        realTwoHands = false;
      }
    }
  }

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
    if (handsInBoxClosedHandCount[index] >= 1) {
      //console.log(`One closed hand in box ${index}`);
      handleStopInstrument(index);
    } else if (openCount === 2 && realTwoHands) {
      //console.log(`Two open hands in box ${index}`);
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
  const colWidth = video.width / numCols;
  const rowBoundaries = getRowBoundaries();

  stroke(255, 255, 255, 77); // Farbe der Linien
  strokeWeight(2); // Dicke der Linien
  drawingContext.setLineDash([8, 8]);

  // Vertikale Linien zeichnen
  for (let i = 1; i < numCols; i++) {
    const x = i * colWidth;

    if (i === 2) {
      line(x, 0, x, rowBoundaries[1]);
      line(x, rowBoundaries[2], x, video.height);
    } else {
      line(x, 0, x, video.height);
    }
  }

  // Horizontale Linien zeichnen
  for (let j = 1; j < numRows; j++) {
    line(0, rowBoundaries[j], video.width, rowBoundaries[j]);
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
    instrumentParts[currentPatternIndex].start(0);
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
}

// //herausfinden was gestoppt werden soll
function handleStopInstrument(index) {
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

  Tone.Transport.start();
  console.log(
    "Sound setup complete. Transport started at BPM:",
    Tone.Transport.bpm.value
  );
}

//Kick Muster
function setupKickInstruments() {
  // Verwende Tone.Player mit Envelopes
  let Kick = new Tone.Player({
    url: "samples/kick.wav",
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
        Kick.start(time + index * Tone.Time("16n"));
      }
    });

    BassPattern1Notes.forEach((play, index) => {
      if (play === 1) {
        Bass.start(time + index * Tone.Time("16n"));
      }
    });
  }, "1m"); // Wiederholungsrate

  KickParts.push(KickPattern1);

  return KickParts;
}

//Kick Übergang Muster
function setupKickDropInstruments() {
  let kickDrop = new Tone.Player("samples/kick.wav").toDestination();

  kickDrop.volume.value = -15;
  let kickDropParts = [];

  const kickDropPattern1 = new Tone.Loop((time) => {
    kickDrop.start(time);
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
        Tom.start(time + index * Tone.Time("16n"));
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
    Snare.start(time);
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
    ClosedHat.start(time);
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
        OpenHat.start(time + index * Tone.Time("16n"));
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
    Bongo.start(time);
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
    Lead.start(time, 0, Lead.buffer.duration); // Spiele das komplette Sample ab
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
    Fill.start(time);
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
