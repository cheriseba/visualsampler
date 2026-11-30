const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

test("sample references use exact filename casing on case-sensitive web hosts", () => {
  const files = new Set(readdirSync(join(__dirname, "samples")));
  const source = readFileSync(join(__dirname, "sketch.js"), "utf8");
  for (const [, filename] of source.matchAll(/["']samples\/([^"']+)["']/g)) {
    assert.ok(files.has(filename), `Sample missing or incorrectly capitalized: ${filename}`);
  }
});

test("open hands must belong to the same field and have sufficient separation; a fist stops that field", () => {
  const context = vm.createContext({
    window: { matchMedia: () => ({ matches: false }), addEventListener() {} },
    document: { addEventListener() {}, querySelectorAll: () => [] },
    console, setTimeout: () => 1,
    Tone: { Transport: { seconds: 4.2 }, Time: () => ({ toSeconds: () => .125 }) },
    fill() {}, noStroke() {}, ellipse() {},
    constrain: (value, min, max) => Math.min(max, Math.max(min, value)),
  });
  vm.runInContext(readFileSync(join(__dirname, "sketch.js"), "utf8"), context);
  vm.runInContext(`
    sessionActive = true;
    const part = { state: "stopped", start(time) { this.state = "started"; this.startTime = time; }, stop() { this.state = "stopped"; } };
    instruments = { kickParts: [part] };
    function hand(x, open) {
      return { keypoints: Array.from({ length: 21 }, (_, index) =>
        ({ x, y: index === 16 ? (open ? 20 : 100) : 70 })) };
    }
    hands = [hand(30, true)];
    drawHands();
  `, context);
  assert.equal(vm.runInContext("visualStates.kick.active", context), false);
  vm.runInContext("hands = [hand(30, true), hand(50, true)]; drawHands()", context);
  assert.equal(vm.runInContext("visualStates.kick.active", context), false);
  vm.runInContext("hands = [hand(30, true), hand(230, true)]; drawHands()", context);
  assert.equal(vm.runInContext("visualStates.kick.active", context), false);
  vm.runInContext("hands = [hand(30, true), hand(120, true), hand(300, true)]; drawHands()", context);
  assert.equal(vm.runInContext("visualStates.kick.active", context), true, "A third hand elsewhere must not invalidate the pair.");
  assert.equal(vm.runInContext("instruments.kickParts[0].startTime", context), 4.25, "Late-activated loops start on the next grid step, not at transport zero.");
  vm.runInContext("hands = [hand(70, false)]; drawHands()", context);
  assert.equal(vm.runInContext("visualStates.kick.active", context), false);
  assert.equal(vm.runInContext("instruments.kickParts[0].state", context), "stopped");
});

test("all nine visual layers render and reduced-motion geometry remains static across beats", () => {
  const window = {};
  vm.runInNewContext(readFileSync(join(__dirname, "visuals.js"), "utf8"), { window });
  const states = Object.fromEntries(["kick", "kickDrop", "tom", "snare", "lead", "closedHat", "openHat", "bongo", "fill"]
    .map((key) => [key, { intensity: 1 }]));
  function render(beat, reduced) {
    const commands = [];
    const ctx = new Proxy({}, {
      get: (_, method) => (...args) => {
        commands.push([method, ...args]);
        if (method === "createRadialGradient") return { addColorStop() {} };
      },
      set: () => true,
    });

    window.drawSamplerVisuals(ctx, states, beat, 640, 480, reduced);
    return commands;
  }
  assert.notDeepEqual(render(0, false), render(1, false));
  assert.deepEqual(render(0, true), render(3, true));
  assert.ok(render(0, false).some(([method]) => method === "ellipse"));
  assert.ok(render(0, false).some(([method]) => method === "lineTo"));
});

test("expired audio ticks are dropped after main-thread stalls rather than restarted simultaneously", () => {
  const starts = [];
  const context = vm.createContext({
    window: { matchMedia: () => ({ matches: false }), addEventListener() {} },
    document: { addEventListener() {} },
    Tone: { immediate: () => 10 },
    player: { start: (...args) => starts.push(args) },
  });
  vm.runInContext(readFileSync(join(__dirname, "sketch.js"), "utf8"), context);
  vm.runInContext("playSample(player, 9); playSample(player, 10); playSample(player, 10.2, 0, 3)", context);
  assert.deepEqual(starts, [[10.2, 0, 3]]);
});

function startupContext({ getUserMedia, startAudio }) {
  const elements = new Map(["sampler-camera", "sampler-demo", "sampler-permission", "sampler-start", "sampler-status"]
    .map((id) => [id, { dataset: {}, disabled: false, textContent: "", hidden: false }]));
  const context = vm.createContext({
    window: { matchMedia: () => ({ matches: false }), addEventListener() {} },
    document: {
      addEventListener() {}, getElementById: (id) => elements.get(id),
      querySelectorAll: () => [],
    },
    navigator: { mediaDevices: { getUserMedia } },
    Tone: {
      start: startAudio, loaded: async () => {}, getContext: () => ({ state: "running" }),
      Destination: { mute: true }, Transport: { start() {}, stop() {} },
    },
    createVideo: () => ({ size() {}, hide() {}, remove() {}, elt: { play: async () => {} } }),
    loop() {}, noLoop() {}, console,
  });
  vm.runInContext(readFileSync(join(__dirname, "sketch.js"), "utf8"), context);
  vm.runInContext("handModelReady = true; handpose = {detectStart() {}, detectStop() {}}; setupInstruments = () => {instruments = {}}; stopAllInstruments = () => {}", context);
  return { context, elements };
}

test("camera permission is requested while audio awaits a gesture; a click resumes the same startup without a second camera request", async () => {
  let audioCalls = 0;
  let cameraCalls = 0;
  let resumeAudio;
  const blockedAudio = new Promise((resolve) => { resumeAudio = resolve; });
  const { context, elements } = startupContext({
    getUserMedia: async () => { cameraCalls++; return { getTracks: () => [] }; },
    startAudio: () => {
      audioCalls++;
      if (audioCalls > 1) resumeAudio();
      return blockedAudio;
    },
  });
  const starting = vm.runInContext("startSampler(true)", context);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(cameraCalls, 1);
  assert.equal(elements.get("sampler-permission").textContent, "Zum Spielen klicken");
  assert.equal(elements.get("sampler-camera").disabled, false);
  await vm.runInContext("startSampler(true)", context);
  await starting;
  assert.equal(cameraCalls, 1);
  assert.equal(vm.runInContext("sessionActive", context), true);
  assert.equal(elements.get("sampler-start").hidden, true);
});

test("a camera grant arriving after stop releases its tracks instead of restarting the sampler", async () => {
  let grantCamera;
  let stopped = 0;
  const { context } = startupContext({
    getUserMedia: () => new Promise((resolve) => { grantCamera = resolve; }),
    startAudio: async () => {},
  });
  const starting = vm.runInContext("startSampler(true)", context);
  vm.runInContext("stopSampler()", context);
  grantCamera({ getTracks: () => [{ stop() { stopped++; } }] });
  await starting;
  assert.equal(stopped, 1);
  assert.equal(vm.runInContext("sessionActive", context), false);
  assert.equal(vm.runInContext("cameraStream == null", context), true);
});
