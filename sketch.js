let video;
let handpose;
let hands = [];

// Breite und Höhe des Videos
const videoW = 640;
const videoH = 480;

let sounds = [];
let numCols = 4;
let numRows = 4;

function preload() {
  // Lade das Handpose-Modell
  handpose = ml5.handPose({
    flipHorizontal: true,
    maxHands: 4 
  });

  // Lade Sounddateien
  for (let i = 0; i < numCols * numRows; i = i + 1) {
    sounds[i] = loadSound(`sounds/sound${i}.wav`);
    sounds[i].setVolume(0.001);
  }
}

function gotHands(results) {
  // Speichert Handergebnisse
  hands = results;
}

function setup() {
  createCanvas(windowWidth, windowHeight);

  // Video starten
  video = createCapture(VIDEO, { flipped: true });
  video.size(videoW, videoH);
  video.hide();

  // Starte Handerkennung
  handpose.detectStart(video, gotHands);
}

function draw() {
  // Skaliere das Video, um es auf der Leinwand anzuzeigen
  scale(width / video.width, height / video.height);
  image(video, 0, 0, video.width, video.height);

  // Funktionen zum Zeichnen von Handpunkten und Raster
  drawHand();
  drawGrid();
}

function drawHand() {
  let colWidth = video.width / numCols;
  let rowHeight = video.height / numRows;

  // Gehe jede Hand durch
  for (let i = 0; i < hands.length; i = i + 1) {
    let hand = hands[i];
    let keypoint9 = hand.keypoints[9];

    // Zeichne Keypoint
    fill(0, 255, 0);
    noStroke();
    ellipse(keypoint9.x, keypoint9.y, 10, 10);

    // Stelle fest, in welchem Raster sich der Punkt befindet
    let colIndex = Math.floor(keypoint9.x / colWidth);
    let rowIndex = Math.floor(keypoint9.y / rowHeight);

    fill(255);
    text(
      'Hand ' + (i + 1) + ' - Keypoint 9: [' + colIndex + ', ' + rowIndex + ']',
      keypoint9.x,
      keypoint9.y - 10
    );

    // Spiele den zugehörigen Sound ab
    let soundIndex = rowIndex * numCols + colIndex;
    if (soundIndex < sounds.length && !sounds[soundIndex].isPlaying()) {
      sounds[soundIndex].play();
    }
  }
}

function drawGrid() {
  let colWidth = video.width / numCols;
  let rowHeight = video.height / numRows;

  // Zeichne Raster
  stroke(255);
  strokeWeight(2);

  // Vertikale Linien
  for (let i = 1; i < numCols; i = i + 1) {
    line(i * colWidth, 0, i * colWidth, video.height);
  }

  // Horizontale Linien
  for (let j = 1; j < numRows; j = j + 1) {
    line(0, j * rowHeight, video.width, j * rowHeight);
  }
}

function windowResized() {
  // Passe die Größe der Leinwand an, wenn das Fenster geändert wird
  resizeCanvas(windowWidth, windowHeight);
}