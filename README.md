# Parallel Tunnel: Lane Survival

An HTML5 Canvas two-level lane-switching obstacle-avoidance game built with vanilla JavaScript, CSS, Canvas rendering, and Web Audio.

## Objective

Move between the upper and lower tunnel lanes, avoid obstacles and moving hazards, survive as long as possible, and complete both levels.

## Play

Open `index.html` in a modern browser. Use `W` / Up Arrow for the upper lane and `S` / Down Arrow for the lower lane.

## Features

- Two-lane tunnel gameplay
- Smooth lane-switching animation
- Two-step interactive tutorial
- Level 1 static barriers and balanced progression
- Level 2 alternating patterns, simultaneous targets, and moving hazards
- Lane warning indicators
- Reliable rectangle collision detection
- Survival scoring and local high score
- Level unlocking and level selection
- Collision, passing, switching, and completion audio feedback
- Responsive progress and score HUD
- Replay and restart controls
- Responsive Canvas layout

## Levels

### Level 1 – Lane Switching Basics

Learn the controls and avoid increasingly frequent static barriers. Complete 42 seconds of survival to unlock Level 2.

### Level 2 – Dual Lane Survival

React to simultaneous lane threats, scanner hazards, orb hazards, complex patterns, and faster movement. Complete 50 seconds to clear Level 2.

## Scoring

- Survive to earn points continuously.
- Passing barriers awards bonus points.
- Passing moving hazards awards additional bonus points.
- The high score is saved in browser localStorage.

## Controls

- `W` or `ArrowUp`: upper lane
- `S` or `ArrowDown`: lower lane

No build step or server is required.

## Project Structure

```text
index.html
style.css
script.js
assets/
  images/
  audio/
README.md
```

## Repository

https://github.com/yaswanthemo28-dotcom/2DGAME-1
