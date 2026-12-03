"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  overlay: document.getElementById("overlay"),
  kicker: document.getElementById("panelKicker"),
  title: document.getElementById("panelTitle"),
  text: document.getElementById("panelText"),
  controls: document.getElementById("controlsPreview"),
  primary: document.getElementById("primaryButton"),
  secondary: document.getElementById("secondaryButton"),
  score: document.getElementById("score"),
  highScore: document.getElementById("highScore"),
  status: document.getElementById("statusText"),
  levelLabel: document.getElementById("levelLabel"),
  progress: document.getElementById("progress"),
  mute: document.getElementById("muteButton")
};

const game = {
  state: "menu",
  level: 1,
  score: 0,
  highScore: 0,
  lastTime: 0,
  loopRunning: false,
  tunnelOffset: 0,
  elapsed: 0,
  obstacleTimer: 1.4,
  obstacleSpeed: 210,
  levelDuration: 42,
  tutorialStep: 0,
  tutorialPassed: false,
  avoidedTutorialObstacle: false,
  scoreMilestone: 0,
  lastSpawnLane: -1,
  level2Unlocked: false,
  level2Complete: false,
  level1Complete: false,
  switchCooldown: 0,
  muted: false
};

const player = {
  lane: 0,
  x: 0,
  y: 0,
  targetY: 0,
  width: 58,
  height: 82,
  runPhase: 0,
  pulse: 0
};

const obstacles = [];
const hazards = [];
const particles = [];
let audioContext = null;

function playTone(kind) {
  if (game.muted) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const settings = {
      switch: [380, 0.04, "sine"],
      pass: [620, 0.06, "triangle"],
      collision: [110, 0.18, "sawtooth"],
      complete: [880, 0.28, "triangle"]
    }[kind] || [440, 0.05, "sine"];
    oscillator.type = settings[2];
    oscillator.frequency.setValueAtTime(settings[0], audioContext.currentTime);
    gain.gain.setValueAtTime(0.035, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + settings[1]);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + settings[1]);
  } catch (_) {}
}

try {
  const savedHighScore = Number(localStorage.getItem("parallelTunnelHighScore"));
  game.highScore = Number.isFinite(savedHighScore) && savedHighScore >= 0 ? Math.floor(savedHighScore) : 0;
  game.level1Complete = localStorage.getItem("parallelTunnelLevel1Complete") === "true";
  game.level2Complete = localStorage.getItem("parallelTunnelLevel2Complete") === "true";
  game.level2Unlocked = game.level1Complete;
} catch (_) {
  game.highScore = 0;
}

function formatScore(value) {
  return String(Math.floor(value)).padStart(5, "0");
}

function updateHud() {
  ui.score.textContent = formatScore(game.score);
  ui.highScore.textContent = formatScore(game.highScore);
  const duration = game.level === 2 ? 50 : 42;
  const progress = game.state === "playing" ? Math.min(100, Math.floor(game.elapsed / duration * 100)) : 0;
  ui.progress.textContent = `${progress}%`;
  ui.levelLabel.textContent = game.level === 2
    ? "TUNNEL OPS // LEVEL 2"
    : "TUNNEL OPS // LEVEL 1";
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * ratio);
  canvas.height = Math.round(rect.height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  syncPlayerToSize();
}

function drawLoading() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#070a18";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#65f7ff";
  ctx.font = "700 18px Consolas";
  ctx.textAlign = "center";
  ctx.fillText("SYSTEM READY", w / 2, h / 2);
}

function laneCenters() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  return [h * 0.32, h * 0.68];
}

function syncPlayerToSize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  player.width = Math.max(42, w * 0.06);
  player.height = Math.max(58, h * 0.15);
  player.x = w * 0.19;
  const centers = laneCenters();
  player.targetY = centers[player.lane] - player.height / 2;
  if (!player.y) player.y = player.targetY;
}

function drawPlayer() {
  syncPlayerToSize();
  const bob = Math.sin(player.runPhase) * 2;
  const x = player.x;
  const y = player.y + bob;

  if (player.pulse > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(101, 247, 255, ${player.pulse * 0.7})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + player.height / 2, player.width * (0.7 + player.pulse * 0.55), player.height * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.shadowColor = "#65f7ff";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#dffcff";
  ctx.beginPath();
  ctx.roundRect(x - player.width / 2, y, player.width, player.height, 12);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#07111c";
  ctx.fillRect(x - player.width * 0.31, y + player.height * 0.23, player.width * 0.62, player.height * 0.13);
  ctx.fillStyle = "#3a86ff";
  ctx.fillRect(x - player.width * 0.28, y + player.height * 0.54, player.width * 0.56, player.height * 0.29);
  ctx.fillStyle = "#ff4fa3";
  ctx.fillRect(x - player.width * 0.38, y + player.height * 0.1, player.width * 0.76, 5);
  ctx.restore();
}

function drawTunnel(offset = 0) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#080d22");
  bg.addColorStop(0.5, "#111735");
  bg.addColorStop(1, "#060815");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const divider = h / 2;
  ctx.fillStyle = "rgba(101, 247, 255, 0.08)";
  ctx.fillRect(0, 0, w, divider - h * 0.04);
  ctx.fillStyle = "rgba(255, 79, 163, 0.035)";
  ctx.fillRect(0, divider + h * 0.04, w, divider - h * 0.04);

  ctx.strokeStyle = "rgba(101, 247, 255, 0.16)";
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.moveTo(0, divider);
  ctx.lineTo(w, divider);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = "rgba(101, 247, 255, 0.28)";
  ctx.lineWidth = 3;
  for (let y = h * 0.08; y < h; y += h * 0.24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const spacing = w * 0.16;
  ctx.fillStyle = "rgba(101, 247, 255, 0.12)";
  for (let x = -(offset % spacing); x < w + spacing; x += spacing) {
    ctx.fillRect(x, 0, 3, h);
  }

  if (game.level === 2) drawLaneWarnings();
}

function drawLaneWarnings() {
  const threats = [...obstacles, ...hazards].filter(threat =>
    threat.x > canvas.clientWidth * 0.62 && threat.x < canvas.clientWidth * 0.92
  );
  if (!threats.length) return;
  const pulse = 0.55 + Math.sin(performance.now() * 0.008) * 0.25;
  ctx.save();
  ctx.fillStyle = `rgba(255, 79, 163, ${pulse * 0.18})`;
  for (const threat of threats) ctx.fillRect(0, laneCenters()[threat.lane] - canvas.clientHeight * 0.11, canvas.clientWidth, canvas.clientHeight * 0.22);
  ctx.restore();
}

function spawnObstacle(lane) {
  if (lane === undefined) {
    lane = Math.random() < 0.62 && game.lastSpawnLane >= 0
      ? 1 - game.lastSpawnLane
      : (Math.random() < 0.5 ? 0 : 1);
  }
  game.lastSpawnLane = lane;
  const h = canvas.clientHeight;
  const w = canvas.clientWidth;
  const types = ["barrier", "gate"];
  const type = types[Math.floor(Math.random() * types.length)];
  const width = type === "gate" ? w * 0.09 : w * 0.065;
  const height = h * (type === "gate" ? 0.23 : 0.18);
  obstacles.push({
    lane,
    type,
    x: w + 30,
    y: laneCenters()[lane] - height / 2,
    width,
    height,
    passed: false
  });
}

function spawnLevel2Pattern() {
  const elapsed = game.elapsed;
  const roll = Math.random();

  if (elapsed > 12 && roll < 0.34) {
    const lane = Math.random() < 0.5 ? 0 : 1;
    spawnObstacle(lane);
    if (lane === 0) spawnObstacle(1);
    else spawnObstacle(0);
  } else if (elapsed > 22 && roll < 0.58) {
    const firstLane = game.lastSpawnLane === 0 ? 1 : 0;
    spawnObstacle(firstLane);
    spawnObstacle(1 - firstLane);
  } else if (roll < 0.82) {
    const lane = 1 - game.lastSpawnLane;
    spawnObstacle(lane);
  } else {
    spawnObstacle(Math.random() < 0.5 ? 0 : 1);
  }

  if (elapsed > 8 && Math.random() < 0.38) spawnMovingHazard();
}

function drawObstacle(obstacle) {
  const x = obstacle.x;
  const y = obstacle.y;
  ctx.save();
  ctx.shadowColor = obstacle.type === "gate" ? "#ff4fa3" : "#ff8a4f";
  ctx.shadowBlur = 16;

  if (obstacle.type === "gate") {
    ctx.fillStyle = "#ff4fa3";
    ctx.fillRect(x, y, obstacle.width, obstacle.height);
    ctx.fillStyle = "#4a1732";
    ctx.fillRect(x + obstacle.width * 0.18, y + obstacle.height * 0.18, obstacle.width * 0.64, obstacle.height * 0.64);
  } else {
    ctx.fillStyle = "#ffb14f";
    ctx.beginPath();
    ctx.roundRect(x, y, obstacle.width, obstacle.height, 8);
    ctx.fill();
    ctx.fillStyle = "#7a351e";
    ctx.fillRect(x + obstacle.width * 0.2, y + obstacle.height * 0.18, obstacle.width * 0.16, obstacle.height * 0.64);
    ctx.fillRect(x + obstacle.width * 0.64, y + obstacle.height * 0.18, obstacle.width * 0.16, obstacle.height * 0.64);
  }
  ctx.restore();
}

function spawnMovingHazard() {
  const h = canvas.clientHeight;
  const w = canvas.clientWidth;
  const lane = Math.random() < 0.5 ? 0 : 1;
  const type = Math.random() < 0.5 ? "orb" : "scanner";
  const size = type === "orb" ? h * 0.075 : h * 0.055;
  hazards.push({
    lane,
    type,
    x: w + 80,
    y: laneCenters()[lane] - size / 2,
    baseY: laneCenters()[lane] - size / 2,
    width: size,
    height: size,
    phase: Math.random() * Math.PI * 2,
    speed: 260 + Math.random() * 55,
    passed: false
  });
}

function drawMovingHazard(hazard) {
  ctx.save();
  ctx.translate(hazard.x + hazard.width / 2, hazard.y + hazard.height / 2);
  ctx.rotate(hazard.phase);
  ctx.shadowColor = hazard.type === "orb" ? "#7c6cff" : "#55ffd8";
  ctx.shadowBlur = 18;
  ctx.fillStyle = hazard.type === "orb" ? "#8d7cff" : "#55ffd8";
  if (hazard.type === "orb") {
    ctx.beginPath();
    ctx.arc(0, 0, hazard.width / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-hazard.width / 2, -hazard.height * 0.3, hazard.width, hazard.height * 0.6);
  }
  ctx.restore();
}

function updateMovingHazards(dt) {
  const h = canvas.clientHeight;
  for (const hazard of hazards) {
    hazard.x -= hazard.speed * dt;
    if (hazard.type === "scanner") {
      hazard.y = hazard.baseY + Math.sin(hazard.phase) * h * 0.09;
      hazard.phase += dt * 3.4;
    } else {
      hazard.phase += dt * 2.2;
    }
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    if (hazards[i].x + hazards[i].width < 0) hazards.splice(i, 1);
  }
}

function endGame() {
  if (game.state !== "playing") return;
  game.state = "gameover";
  playTone("collision");
  for (let i = 0; i < 18; i++) {
    particles.push({
      x: player.x,
      y: player.y + player.height / 2,
      vx: (Math.random() - 0.5) * 260,
      vy: (Math.random() - 0.5) * 260,
      life: 0.7,
      color: i % 2 ? "#ff4fa3" : "#65f7ff"
    });
  }
  ui.overlay.classList.add("visible");
  ui.kicker.textContent = "RUN TERMINATED";
  ui.title.textContent = "COLLISION";
  ui.text.textContent = `Score: ${formatScore(game.score)} // Avoid the next barrier by switching lanes.`;
  ui.controls.style.display = "none";
  ui.primary.textContent = `RESTART LEVEL ${game.level}`;
  ui.secondary.textContent = "MAIN MENU";
  ui.secondary.style.display = "block";
  ui.status.textContent = "COLLISION // RUN ENDED";
}

function completeLevel() {
  if (game.state !== "playing") return;
  game.state = "levelcompleted";
  game.score = Math.floor(game.score);
  playTone("complete");
  if (game.score > game.highScore) game.highScore = game.score;
  if (game.level === 1) {
    game.level1Complete = true;
    game.level2Unlocked = true;
  } else {
    game.level2Complete = true;
  }
  try {
    localStorage.setItem("parallelTunnelHighScore", String(game.highScore));
    if (game.level === 1) localStorage.setItem("parallelTunnelLevel1Complete", "true");
    if (game.level === 2) localStorage.setItem("parallelTunnelLevel2Complete", "true");
  } catch (_) {}
  updateHud();
  ui.overlay.classList.add("visible");
  ui.kicker.textContent = `LEVEL ${game.level} // COMPLETE`;
  ui.title.textContent = "TUNNEL CLEARED";
  ui.text.textContent = game.level === 1
    ? `Final score: ${formatScore(game.score)} // Level 2 is now unlocked.`
    : `Final score: ${formatScore(game.score)} // Dual Lane Survival cleared.`;
  ui.controls.style.display = "none";
  if (game.level === 1) {
    ui.primary.textContent = "PLAY LEVEL 2";
    ui.secondary.textContent = "REPLAY LEVEL 1";
  } else {
    ui.primary.textContent = "REPLAY LEVEL 2";
    ui.secondary.textContent = "LEVEL SELECTION";
  }
  ui.secondary.style.display = "block";
  ui.status.textContent = `LEVEL ${game.level} COMPLETE`;
}

function completeTutorial() {
  ui.overlay.classList.add("visible");
  ui.kicker.textContent = "TUTORIAL // COMPLETE";
  ui.title.textContent = "SYSTEM READY";
  ui.text.textContent = "You can switch lanes and avoid obstacles. Level 1 is now unlocked.";
  ui.controls.style.display = "none";
  ui.primary.textContent = "START LEVEL 1";
  ui.secondary.textContent = "REPLAY TUTORIAL";
  ui.secondary.style.display = "block";
  ui.status.textContent = "TUTORIAL COMPLETE";
}

function updateObstacles(dt) {
  for (const obstacle of obstacles) {
    obstacle.x -= game.obstacleSpeed * dt;

    if (!obstacle.passed && obstacle.x + obstacle.width < player.x - player.width / 2) {
      obstacle.passed = true;
      if (obstacle.lane !== player.lane) {
        game.score += 100;
        playTone("pass");
        if (game.score > game.highScore) {
          game.highScore = game.score;
          try { localStorage.setItem("parallelTunnelHighScore", String(game.highScore)); } catch (_) {}
        }
        updateHud();
        if (game.state === "tutorial" && game.tutorialStep === 1) {
          game.tutorialPassed = true;
          game.tutorialStep = 2;
          completeTutorial();
        }
      }
    }

    const playerLeft = player.x - player.width * 0.38;
    const playerRight = player.x + player.width * 0.38;
    const playerTop = player.y + player.height * 0.12;
    const playerBottom = player.y + player.height * 0.88;
    const obstacleRight = obstacle.x + obstacle.width;
    const obstacleBottom = obstacle.y + obstacle.height;
    const overlap =
      playerRight > obstacle.x &&
      playerLeft < obstacleRight &&
      playerBottom > obstacle.y &&
      playerTop < obstacleBottom &&
      obstacle.lane === player.lane;
    if (overlap) endGame();
  }
  for (let i = obstacles.length - 1; i >= 0; i--) {
    if (obstacles[i].x + obstacles[i].width < 0) obstacles.splice(i, 1);
  }
}

function updateParticles(dt) {
  for (const particle of particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
}

function drawParticles() {
  ctx.save();
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, 4, 4);
  }
  ctx.restore();
}

function checkHazardCollisions() {
  for (const hazard of hazards) {
    const playerRect = {
      left: player.x - player.width * 0.38,
      right: player.x + player.width * 0.38,
      top: player.y + player.height * 0.12,
      bottom: player.y + player.height * 0.88
    };
    const overlap =
      playerRect.right > hazard.x &&
      playerRect.left < hazard.x + hazard.width &&
      playerRect.bottom > hazard.y &&
      playerRect.top < hazard.y + hazard.height;
    if (overlap) endGame();
  }

  for (const hazard of hazards) {
    if (!hazard.passed && hazard.x + hazard.width < player.x - player.width / 2) {
      hazard.passed = true;
      game.score += 125;
      playTone("pass");
      updateHud();
    }
  }
}

function switchLane(lane) {
  if (lane < 0 || lane > 1) return;
  if (player.lane === lane) return;
  if (game.switchCooldown > 0) return;
  player.lane = lane;
  player.targetY = laneCenters()[lane] - player.height / 2;
  player.pulse = 1;
  game.switchCooldown = 0.06;
  playTone("switch");
  if (game.state === "tutorial" && game.tutorialStep === 0) {
    game.tutorialStep = 1;
    obstacles.length = 0;
    spawnObstacle(lane === 0 ? 1 : 0);
    ui.overlay.classList.remove("visible");
    ui.kicker.textContent = "TUTORIAL // STEP 2";
    ui.status.textContent = "SWITCH COMPLETE // DODGE THE BARRIER";
  }
}

window.addEventListener("keydown", (event) => {
  if (!["ArrowUp", "ArrowDown", "w", "W", "s", "S"].includes(event.key)) return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.key === "ArrowUp" || event.key === "w" || event.key === "W") switchLane(0);
  if (event.key === "ArrowDown" || event.key === "s" || event.key === "S") switchLane(1);
});

function updatePlayer(dt) {
  const difference = player.targetY - player.y;
  player.y += difference * Math.min(1, dt * 14);
  if (Math.abs(difference) < 0.5) player.y = player.targetY;
  player.runPhase += dt * 11;
  player.pulse = Math.max(0, player.pulse - dt * 2.8);
  game.switchCooldown = Math.max(0, game.switchCooldown - dt);
}

function gameLoop(timestamp) {
  if (!game.loopRunning) return;
  const dt = game.lastTime ? Math.min((timestamp - game.lastTime) / 1000, 0.034) : 0;
  game.lastTime = timestamp;

  if (game.state === "playing") {
    game.tunnelOffset += dt * 180;
    game.elapsed += dt;
    game.score += dt * 10;
    if (game.score > game.highScore) {
      game.highScore = Math.floor(game.score);
      try { localStorage.setItem("parallelTunnelHighScore", String(game.highScore)); } catch (_) {}
    }
    const milestone = Math.floor(game.score / 500);
    if (milestone > game.scoreMilestone) {
      game.scoreMilestone = milestone;
      ui.status.textContent = `SURVIVAL BONUS // ${formatScore(game.score)}`;
    }
    updateHud();
    game.obstacleTimer -= dt;
    game.obstacleSpeed = 210 + Math.min(150, game.elapsed * 3.8);
    if (game.obstacleTimer <= 0) {
      const difficulty = Math.min(game.elapsed / game.levelDuration, 1);
      if (game.level === 2) {
        game.obstacleSpeed = 300 + Math.min(190, game.elapsed * 5.2);
        spawnLevel2Pattern();
        game.obstacleTimer = 1.05 - difficulty * 0.32 + Math.random() * 0.28;
      } else {
        spawnObstacle();
        game.obstacleTimer = 1.45 - difficulty * 0.55 + Math.random() * 0.35;
      }
    }
    updateObstacles(dt);
    if (game.level === 2) {
      updateMovingHazards(dt);
      checkHazardCollisions();
    }
    if (game.elapsed >= game.levelDuration) completeLevel();
  } else if (game.state === "tutorial" && game.tutorialStep === 1) {
    game.tunnelOffset += dt * 180;
    game.obstacleSpeed = 210;
    updateObstacles(dt);
  }
  drawTunnel(game.tunnelOffset);
  for (const obstacle of obstacles) drawObstacle(obstacle);
  for (const hazard of hazards) drawMovingHazard(hazard);
  updateParticles(dt);
  drawParticles();
  updatePlayer(dt);
  drawPlayer();
  requestAnimationFrame(gameLoop);
}

function startLoop() {
  if (game.loopRunning) return;
  game.loopRunning = true;
  game.lastTime = 0;
  requestAnimationFrame(gameLoop);
}

function showTutorialStep() {
  ui.overlay.classList.add("visible");
  ui.controls.style.display = "flex";
  ui.secondary.style.display = "block";
  ui.secondary.textContent = "SKIP TUTORIAL";
  if (game.tutorialStep === 0) {
    ui.kicker.textContent = "TUTORIAL // STEP 1";
    ui.title.textContent = "TWO LANES";
    ui.text.textContent = "Press UP/W or DOWN/S to move between the upper and lower lanes.";
    ui.primary.textContent = "PRACTICE SWITCH";
  } else {
    ui.kicker.textContent = "TUTORIAL // STEP 2";
    ui.title.textContent = "AVOID THE BARRIER";
    ui.text.textContent = "An orange barrier is approaching. Switch away from its lane.";
    ui.primary.textContent = "CONTINUE";
    obstacles.length = 0;
    spawnObstacle(player.lane === 0 ? 1 : 0);
  }
}

function startTutorial() {
  resetRun();
  game.state = "tutorial";
  game.tutorialStep = 0;
  game.tutorialPassed = false;
  showTutorialStep();
  startLoop();
}

function startPlaying(skipTutorial = false) {
  resetRun(game.level);
  game.state = "playing";
  ui.overlay.classList.remove("visible");
  ui.status.textContent = `LEVEL ${game.level} // ACTIVE`;
  startLoop();
}

function startLevel(level) {
  if (level === 2 && !game.level2Unlocked) return;
  game.level = level;
  resetRun(level);
  if (level === 2) {
    game.state = "levelintro";
    game.levelDuration = 50;
    game.obstacleTimer = 1.25;
    ui.overlay.classList.add("visible");
    ui.kicker.textContent = "LEVEL 2 // DUAL LANE SURVIVAL";
    ui.title.textContent = "DUAL TARGETS";
    ui.text.textContent = "Watch both lanes. Moving hazards and simultaneous barriers require early lane decisions.";
    ui.controls.style.display = "none";
    ui.primary.textContent = "START LEVEL 2";
    ui.secondary.textContent = "LEVEL SELECTION";
  } else {
    game.levelDuration = 42;
    startTutorial();
  }
  startLoop();
}

function showLevelSelection() {
  game.state = "levelselection";
  game.level = 1;
  obstacles.length = 0;
  hazards.length = 0;
  ui.overlay.classList.add("visible");
  ui.kicker.textContent = "LEVEL SELECTION";
  ui.title.textContent = "CHOOSE A TUNNEL";
  ui.text.textContent = game.level2Unlocked
    ? "Level 1 available // Level 2 unlocked."
    : "Level 1 available // Complete it to unlock Level 2.";
  ui.controls.style.display = "flex";
  ui.primary.textContent = "PLAY LEVEL 1";
  ui.secondary.textContent = game.level2Unlocked ? "PLAY LEVEL 2" : "LEVEL 2 // LOCKED";
  ui.secondary.style.display = "block";
  ui.status.textContent = "LEVEL SELECTION";
}

function showMainMenu() {
  game.state = "menu";
  game.level = 1;
  obstacles.length = 0;
  hazards.length = 0;
  particles.length = 0;
  ui.overlay.classList.add("visible");
  ui.kicker.textContent = "PARALLEL TUNNEL";
  ui.title.textContent = "LANE SURVIVAL";
  ui.text.textContent = "Switch lanes. Dodge barriers. Unlock the advanced tunnel.";
  ui.controls.style.display = "flex";
  ui.primary.textContent = "START LEVEL 1";
  ui.secondary.textContent = "LEVEL SELECTION";
  ui.secondary.style.display = "block";
  ui.status.textContent = "SYSTEM READY";
  updateHud();
}

function resetRun(level = game.level) {
  obstacles.length = 0;
  hazards.length = 0;
  particles.length = 0;
  game.score = 0;
  game.elapsed = 0;
  game.obstacleTimer = 1.7;
  game.obstacleSpeed = 210;
  game.tunnelOffset = 0;
  game.scoreMilestone = 0;
  game.lastSpawnLane = -1;
  game.switchCooldown = 0;
  player.lane = 0;
  player.y = laneCenters()[0] - player.height / 2;
  player.targetY = player.y;
  updateHud();
}

window.addEventListener("resize", resizeCanvas);
ui.mute.addEventListener("click", () => {
  game.muted = !game.muted;
  ui.mute.textContent = game.muted ? "SOUND OFF" : "SOUND ON";
});
ui.primary.addEventListener("click", () => {
  if (game.state === "menu") {
    startTutorial();
  } else if (game.state === "levelselection") {
    startLevel(1);
  } else if (game.level === 2 && game.state === "levelintro") {
    game.state = "playing";
    ui.overlay.classList.remove("visible");
    ui.status.textContent = "LEVEL 2 // ACTIVE";
  } else if (game.state === "levelcompleted" && game.level === 1) {
    startLevel(2);
  } else if (game.state === "levelcompleted") {
    startLevel(game.level);
  } else if (game.state === "gameover") {
    startLevel(game.level);
  } else if (game.state === "tutorial" && game.tutorialStep === 0) {
    ui.overlay.classList.remove("visible");
  } else if (game.state === "tutorial" && game.tutorialPassed) {
    startPlaying(true);
  } else {
    startPlaying(true);
  }
});
ui.secondary.addEventListener("click", () => {
  if (game.state === "menu") {
    showLevelSelection();
  } else if (game.state === "levelselection") {
    if (game.level2Unlocked) startLevel(2);
  } else if (game.state === "tutorial") {
    startTutorial();
  } else if (game.state === "levelcompleted" && game.level === 1) {
    startLevel(1);
  } else if (game.state === "levelcompleted") {
    showLevelSelection();
  } else if (game.state === "gameover") {
    showLevelSelection();
  } else {
    startPlaying(true);
  }
});

resizeCanvas();
updateHud();
drawLoading();
syncPlayerToSize();
drawPlayer();