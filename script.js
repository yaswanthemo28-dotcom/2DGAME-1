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