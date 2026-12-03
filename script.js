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