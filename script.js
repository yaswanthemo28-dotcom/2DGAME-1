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
  status: document.getElementById("statusText")
};

const game = {
  state: "menu",
  level: 1,
  score: 0,
  highScore: 0,
  lastTime: 0,
  loopRunning: false
};

const player = {
  lane: 0,
  x: 0,
  y: 0,
  targetY: 0,
  width: 58,
  height: 82,
  runPhase: 0
};

try {
  game.highScore = Number(localStorage.getItem("parallelTunnelHighScore")) || 0;
} catch (_) {
  game.highScore = 0;
}

function formatScore(value) {
  return String(value).padStart(5, "0");
}

function updateHud() {
  ui.score.textContent = formatScore(game.score);
  ui.highScore.textContent = formatScore(game.highScore);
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
}

window.addEventListener("resize", resizeCanvas);
ui.primary.addEventListener("click", () => {
  ui.overlay.classList.remove("visible");
  game.state = "playing";
  ui.status.textContent = "LEVEL 1 // ACTIVE";
});
ui.secondary.addEventListener("click", () => {
  ui.overlay.classList.remove("visible");
  game.state = "playing";
  ui.status.textContent = "LEVEL 1 // ACTIVE";
});

resizeCanvas();
updateHud();
drawLoading();
syncPlayerToSize();
drawPlayer();