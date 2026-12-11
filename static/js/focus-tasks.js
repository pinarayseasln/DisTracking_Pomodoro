const portal = document.getElementById("focusResetScreen");
const emergencyButton = document.getElementById("lostFocusBtn");
const portalHome = document.getElementById("portalHome");
const portalActivity = document.getElementById("portalActivity");
const activityTitle = document.getElementById("activityTitle");
const activityDescription = document.getElementById("activityDescription");
const activityStage = document.getElementById("activityStage");
const activityStatus = document.getElementById("activityStatus");
const portalFeelingStep = document.getElementById("portalFeelingStep");
const portalSuggestionsStep = document.getElementById("portalSuggestionsStep");
const emergencyActivityGrid = document.getElementById("emergencyActivityGrid");
const suggestionsTitle = document.getElementById("suggestionsTitle");
const suggestionsSubtitle = document.getElementById("suggestionsSubtitle");

let activityInterval = null;
let activityTimeout = null;
let activeActivity = null;
let selectedFeeling = null;
let activityFinished = false;
let emergencyActivityCount = 0;
const MAX_EMERGENCY_ACTIVITIES = 2;
const EMERGENCY_USED_KEY = "distrackingEmergencyUsedSessionId";
let currentPomodoroSessionId = null;
let currentPomodoroMode = null;

function syncEmergencyButton() {
  const usedForSession = currentPomodoroSessionId &&
    localStorage.getItem(EMERGENCY_USED_KEY) === String(currentPomodoroSessionId);
  const unavailable = !currentPomodoroSessionId || currentPomodoroMode !== "focus" || Boolean(usedForSession);
  emergencyButton.disabled = unavailable;
  emergencyButton.classList.toggle("is-used", Boolean(usedForSession));
  emergencyButton.textContent = usedForSession ? "USED THIS POMODORO" : "EMERGENCY BUTTON";
  emergencyButton.setAttribute("aria-disabled", String(unavailable));
}

document.addEventListener("pomodoro:session-updated", (event) => {
  currentPomodoroSessionId = event.detail?.sessionId ? String(event.detail.sessionId) : null;
  currentPomodoroMode = event.detail?.mode ?? null;
  syncEmergencyButton();
});

function stopActivityClock() {
  if (activityInterval !== null) {
    window.clearInterval(activityInterval);
    activityInterval = null;
  }
  if (activityTimeout !== null) {
    window.clearTimeout(activityTimeout);
    activityTimeout = null;
  }
}

function showPortalHome() {
  stopActivityClock();
  activityFinished = false;
  document.onkeydown = null;
  activeActivity = null;
  portalHome.hidden = false;
  portalActivity.hidden = true;
  document.getElementById("backToActivities").hidden = false;
  activityStage.replaceChildren();
  activityStatus.textContent = "";
  showFeelingStep();
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function startCountdown(seconds, onTick, onFinish) {
  stopActivityClock();
  activityFinished = false;
  let remaining = seconds;
  onTick(remaining);
  activityInterval = window.setInterval(() => {
    remaining -= 1;
    onTick(remaining);
    if (remaining <= 0) {
      stopActivityClock();
      if (activityFinished) return;
      onFinish();
    }
  }, 1000);
}

function showActivityFinished() {
  if (activityFinished) return;
  activityFinished = true;
  stopActivityClock();
  document.onkeydown = null;
  activityStage.replaceChildren();
  activityStatus.textContent = "";
  const screen = makeElement("div", "emergency-finish-screen");
  const icon = makeElement("div", "emergency-finish-icon", "🌟");
  const heading = makeElement("h2", "emergency-finish-title", "Recharge complete!");
  const message = makeElement("p", "emergency-finish-message", "Would you like one more little activity before returning to focus?");
  const encouragement = makeElement("p", "emergency-finish-quote", "You are doing great. Take it one step at a time. 💚");
  screen.append(icon, heading, message, encouragement);

  const actions = makeElement("div", "emergency-finish-actions");
  if (emergencyActivityCount < MAX_EMERGENCY_ACTIVITIES) {
    const another = makeElement("button", "emergency-finish-primary", "Choose one more activity →");
    another.type = "button";
    another.addEventListener("click", () => {
      activityFinished = false;
      portalHome.hidden = false;
      portalActivity.hidden = true;
      showRecommendations(selectedFeeling);
    });
    actions.append(another);
  }
  const returnButton = makeElement("button", "emergency-finish-secondary", "I'm ready to focus");
  returnButton.type = "button";
  returnButton.addEventListener("click", closePortal);
  actions.append(returnButton);
  screen.append(actions);
  activityStage.append(screen);
  document.getElementById("backToActivities").hidden = true;
}

const ACTIVITY_LIBRARY = {
  brain: { icon: "🎮", name: "Mini Games", description: "Riddles, a little maze, and matching challenges.", duration: "2 min" },
  breathing: { icon: "🌬️", name: "Deep Breathing", description: "Slow down and reset your breathing.", duration: "1 min" },
  eyes: { icon: "👀", name: "Eye Rest", description: "Give your eyes a screen break.", duration: "20 sec" },
  refresh: { icon: "⚡", name: "Quick Refresh", description: "A little movement to recharge.", duration: "1 min" },
};

const FEELING_RECOMMENDATIONS = {
  distracted: ["brain", "refresh", "eyes", "breathing"],
  mentally_tired: ["breathing", "eyes", "brain", "refresh"],
  physically_tired: ["refresh", "breathing", "eyes", "brain"],
  bored: ["brain", "refresh", "breathing", "eyes"],
  overwhelmed: ["breathing", "eyes", "refresh", "brain"],
  screen_tired: ["eyes", "breathing", "refresh", "brain"],
};

function showFeelingStep() {
  selectedFeeling = null;
  portalFeelingStep.hidden = false;
  portalSuggestionsStep.hidden = true;
  document.querySelectorAll("[data-feeling]").forEach((button) => {
    button.classList.remove("is-selected");
    button.setAttribute("aria-pressed", "false");
  });
}

function showRecommendations(feeling) {
  selectedFeeling = feeling;
  const ordered = FEELING_RECOMMENDATIONS[feeling];
  if (!ordered) return;
  const selected = ordered.slice(0, 3);
  const feelingLabel = document.querySelector(`[data-feeling="${feeling}"] strong`)?.textContent || "your mood";
  suggestionsTitle.textContent = "A little reset, picked for you.";
  suggestionsSubtitle.textContent = `Because ${feelingLabel.toLocaleLowerCase()}, here are three activities to try.`;
  emergencyActivityGrid.replaceChildren();

  selected.forEach((id) => {
    const activity = ACTIVITY_LIBRARY[id];
    const card = document.createElement("button");
    card.type = "button";
    card.className = "emergency-activity-card";
    card.dataset.activity = id;
    const icon = makeElement("span", "emergency-activity-icon", activity.icon);
    const name = makeElement("span", "emergency-activity-name", activity.name);
    const description = makeElement("span", "emergency-activity-description", activity.description);
    const duration = makeElement("span", "emergency-activity-meta", activity.duration);
    card.append(icon, name, description, duration);
    card.addEventListener("click", () => openActivity(id));
    emergencyActivityGrid.append(card);
  });

  portalFeelingStep.hidden = true;
  portalSuggestionsStep.hidden = false;
}

function returnToRecommendations() {
  stopActivityClock();
  activityFinished = false;
  document.onkeydown = null;
  activeActivity = null;
  portalHome.hidden = false;
  portalActivity.hidden = true;
  document.getElementById("backToActivities").hidden = false;
  activityStage.replaceChildren();
  activityStatus.textContent = "";
  if (selectedFeeling) showRecommendations(selectedFeeling);
  else showFeelingStep();
}

function openActivity(id) {
  if (emergencyActivityCount >= MAX_EMERGENCY_ACTIVITIES) return;
  stopActivityClock();
  activityFinished = false;
  document.getElementById("backToActivities").hidden = false;
  document.onkeydown = null;
  activeActivity = id;
  portalHome.hidden = true;
  portalActivity.hidden = false;
  activityStage.replaceChildren();
  activityStatus.textContent = "";

  const activities = {
    brain: {
      eyebrow: "MINI GAMES",
      title: "Pick a tiny challenge",
      description: "Choose a riddle, maze, or matching game. You have two minutes.",
      render: renderBrainGame,
    },
    breathing: {
      eyebrow: "DEEP BREATHING",
      title: "Breathe in. Breathe out.",
      description: "Follow the circle and let your breathing slow down.",
      render: renderBreathing,
    },
    eyes: {
      eyebrow: "EYE REST",
      title: "Give your eyes a break",
      description: "Look away from the screen and focus on something in the distance.",
      render: renderEyeRest,
    },
    refresh: {
      eyebrow: "QUICK REFRESH",
      title: "Move a little",
      description: "A short movement break to wake up your body.",
      render: renderQuickRefresh,
    },
  };

  const activity = activities[id];
  if (!activity) return;
  document.getElementById("activityEyebrow").textContent = activity.eyebrow;
  activityTitle.textContent = activity.title;
  activityDescription.textContent = activity.description;

  // Mini Games opens directly to the game chooser. A selected game is shown
  // underneath a compact confirmation modal, so the user can preview it first.
  if (id === "brain") {
    activity.render();
    return;
  }

  // Other reset activities retain their existing start confirmation flow.
  const preview = makeElement("div", "emergency-activity-preview");
  const previewIcon = makeElement("div", "emergency-activity-preview-icon", ACTIVITY_LIBRARY[id]?.icon || "✨");
  const previewText = makeElement("p", "emergency-game-feedback", "Take a look first. Your activity will only begin when you press Start.");
  const actions = makeElement("div", "emergency-activity-preview-actions");
  const startButton = makeElement("button", "emergency-action-button", "Start activity →");
  startButton.type = "button";
  startButton.addEventListener("click", () => {
    if (emergencyActivityCount >= MAX_EMERGENCY_ACTIVITIES) return;
    emergencyActivityCount += 1;
    activityStage.replaceChildren();
    activity.render();
  });
  const backButton = makeElement("button", "emergency-action-button is-secondary", "← Back to activities");
  backButton.type = "button";
  backButton.addEventListener("click", returnToRecommendations);
  actions.append(startButton, backButton);
  preview.append(previewIcon, previewText, actions);
  activityStage.append(preview);
}

function renderBrainGame() {
  const menuTitle = makeElement("h3", "emergency-game-question", "Choose a mini game");
  const menu = makeElement("div", "mini-game-menu");
  [
    ["riddle", "🧩", "Quick Riddle", "Solve a short brain teaser"],
    ["maze", "🧭", "Mini Maze", "Find your way to the goal"],
    ["matching", "🃏", "Memory Match", "Find all matching pairs"],
  ].forEach(([id, icon, title, description]) => {
    const button = makeElement("button", "mini-game-choice");
    button.type = "button";
    button.append(makeElement("span", "mini-game-choice-icon", icon), makeElement("strong", "", title), makeElement("small", "", description));
    button.addEventListener("click", () => showMiniGamePreview(id));
    menu.append(button);
  });
  activityStage.append(menuTitle, menu);
}


function showMiniGamePreview(id) {
  const gameDetails = {
    riddle: { title: "Quick Riddle", icon: "🧩", description: "Solve a short brain teaser." },
    maze: { title: "Mini Maze", icon: "🧭", description: "Find the path from the start to the star." },
    matching: { title: "Memory Match", icon: "🃏", description: "Turn over cards and find the matching pairs." },
  };
  const details = gameDetails[id];
  if (!details) return;

  activityStage.replaceChildren();
  activityStage.style.position = "relative";
  activityStage.style.isolation = "isolate";
  activityStage.style.minHeight = "390px";

  // The selected game is rendered as the actual background content.
  const preview = makeElement("div", `mini-game-live-preview mini-game-live-preview-${id}`);
  Object.assign(preview.style, {
    boxSizing: "border-box",
    position: "relative",
    zIndex: "0",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: "8px",
    width: "100%",
    minHeight: "390px",
    padding: "20px 22px",
    border: "1px solid rgba(225, 67, 105, .25)",
    borderRadius: "16px",
    background: "linear-gradient(145deg, #24141d, #170f15)",
    color: "#f7e9e5",
    textAlign: "center",
  });

  const heading = makeElement("div", "mini-game-preview-heading", `${details.icon}  ${details.title}`);
  Object.assign(heading.style, {
    position: "relative",
    zIndex: "1",
    color: "#f7d8d0",
    fontSize: "19px",
    fontWeight: "800",
    lineHeight: "1.3",
  });
  const description = makeElement("p", "mini-game-preview-description", details.description);
  Object.assign(description.style, {
    position: "relative",
    zIndex: "1",
    margin: "0",
    color: "rgba(255, 235, 230, .82)",
    fontSize: "13px",
    lineHeight: "1.45",
  });
  preview.append(heading, description);

  if (id === "maze") {
    // A larger maze sits behind the confirmation panel, so its routes remain
    // visible around the panel edges instead of disappearing underneath it.
    const layout = generateMaze(4);
    const board = makeElement("div", "mini-maze-board mini-maze-preview-board");
    const dimension = layout.length;
    const cellSize = 36;
    Object.assign(board.style, {
      position: "absolute",
      left: "50%",
      top: "54%",
      transform: "translate(-50%, -50%) scaleX(1.42)",
      transformOrigin: "center center",
      display: "grid",
      gridTemplateColumns: `repeat(${dimension}, ${cellSize}px)`,
      gridTemplateRows: `repeat(${dimension}, ${cellSize}px)`,
      gap: "3px",
      width: "max-content",
      padding: "10px",
      border: "1px solid rgba(239, 91, 127, .42)",
      borderRadius: "12px",
      background: "#100c11",
      boxShadow: "0 8px 24px rgba(0, 0, 0, .3)",
    });

    layout.forEach((row, r) => row.forEach((cell, c) => {
      const isStart = r === 1 && c === 1;
      const isGoal = cell === "G";
      const isWall = cell === "#";
      const tile = makeElement(
        "span",
        `mini-maze-cell ${isWall ? "is-wall" : ""}`,
        isStart ? "🙂" : isGoal ? "⭐" : ""
      );
      Object.assign(tile.style, {
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: `${cellSize}px`,
        height: `${cellSize}px`,
        borderRadius: "5px",
        border: isWall ? "1px solid rgba(239, 91, 127, .24)" : "1px solid rgba(255, 225, 220, .1)",
        background: isWall ? "#713047" : "#30202a",
        color: "#fff0e9",
        fontSize: "19px",
        lineHeight: "1",
      });
      board.append(tile);
    }));
    preview.append(board);
  } else if (id === "matching") {
    const cards = makeElement("div", "mini-match-preview-board");
    Object.assign(cards.style, {
      display: "grid",
      gridTemplateColumns: "repeat(3, 58px)",
      gap: "9px",
      marginTop: "8px",
    });
    ["?", "?", "?", "?", "?", "?"].forEach((symbol) => {
      const card = makeElement("span", "mini-match-preview-card", symbol);
      Object.assign(card.style, {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "58px",
        height: "68px",
        border: "1px solid rgba(239, 91, 127, .5)",
        borderRadius: "10px",
        background: "#321a28",
        color: "#f6a0b3",
        fontSize: "24px",
        fontWeight: "800",
      });
      cards.append(card);
    });
    preview.append(cards);
  } else {
    const sample = makeElement("div", "mini-riddle-preview-question", "What has keys but cannot open locks?");
    Object.assign(sample.style, {
      maxWidth: "390px",
      marginTop: "10px",
      padding: "18px 24px",
      border: "1px solid rgba(239, 91, 127, .35)",
      borderRadius: "12px",
      background: "#321a28",
      color: "#fff0e9",
      fontSize: "17px",
      fontWeight: "700",
      lineHeight: "1.45",
    });
    preview.append(sample);
  }

  // A compact translucent overlay sits on top of the visible game preview.
  const modal = makeElement("div", "mini-game-start-overlay");
  Object.assign(modal.style, {
    position: "absolute",
    inset: "0",
    zIndex: "5",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    padding: "16px",
    borderRadius: "16px",
    background: "rgba(9, 7, 11, .48)",
    backdropFilter: "blur(2px)",
    WebkitBackdropFilter: "blur(2px)",
  });
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-label", "Start activity");

  const modalCard = makeElement("div", "mini-game-start-card");
  Object.assign(modalCard.style, {
    boxSizing: "border-box",
    width: "min(430px, 100%)",
    padding: "22px 24px",
    border: "1px solid rgba(239, 91, 127, .58)",
    borderRadius: "18px",
    background: "linear-gradient(145deg, #21131b, #120e13)",
    color: "#fff0e9",
    textAlign: "center",
    boxShadow: "0 18px 50px rgba(0, 0, 0, .48), 0 0 22px rgba(225, 54, 91, .12)",
  });

  const modalEyebrow = makeElement("p", "mini-game-start-eyebrow", "READY WHEN YOU ARE");
  Object.assign(modalEyebrow.style, {
    margin: "0 0 7px",
    color: "#ed6b8a",
    fontSize: "10px",
    fontWeight: "800",
    letterSpacing: ".14em",
  });
  const modalTitle = makeElement("h3", "mini-game-start-title", "Would you like to start?");
  Object.assign(modalTitle.style, {
    margin: "0 0 8px",
    color: "#fff0e9",
    fontSize: "20px",
    fontWeight: "800",
    lineHeight: "1.3",
  });
  const modalText = makeElement("p", "mini-game-start-text", "Your game is ready. The two-minute challenge begins when you continue.");
  Object.assign(modalText.style, {
    margin: "0 0 16px",
    color: "rgba(255, 240, 234, .78)",
    fontSize: "12px",
    lineHeight: "1.5",
  });
  const actions = makeElement("div", "mini-game-start-actions");
  Object.assign(actions.style, {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px",
  });

  const start = makeElement("button", "emergency-action-button", "Start activity →");
  start.type = "button";
  start.addEventListener("click", () => {
    if (emergencyActivityCount >= MAX_EMERGENCY_ACTIVITIES) return;
    emergencyActivityCount += 1;
    activityStage.replaceChildren();
    if (id === "riddle") renderRiddleGame();
    if (id === "maze") renderMazeGame();
    if (id === "matching") renderMatchingGame();
  });

  const cancel = makeElement("button", "emergency-action-button is-secondary", "← Back to games");
  cancel.type = "button";
  cancel.addEventListener("click", () => renderBrainGame());

  actions.append(start, cancel);
  modalCard.append(modalEyebrow, modalTitle, modalText, actions);
  modal.append(modalCard);
  activityStage.append(preview, modal);
}
function addGameTimer(seconds, label = "Time left", onExpire = null) {
  const timer = makeElement("p", "emergency-countdown mini-game-timer", `${label}: ${seconds}s`);
  activityStage.append(timer);
  startCountdown(seconds, (remaining) => {
    timer.textContent = `${label}: ${remaining}s`;
  }, () => {
    if (onExpire) onExpire();
    showActivityFinished();
  });
  return timer;
}

function renderRiddleGame() {
  let round = 0;
  const puzzles = [
    { question: "What has keys but cannot open locks?", answer: "piano", hint: "You can play music on it." },
    { question: "What gets wetter the more it dries?", answer: "towel", hint: "You probably use it after a shower." },
    { question: "What has a face and two hands but no arms or legs?", answer: "clock", hint: "You can find one on a wall." },
    { question: "I speak without a mouth and hear without ears. What am I?", answer: "echo", hint: "You might hear me in a canyon." },
    { question: "The more you take, the more you leave behind. What are they?", answer: "footsteps", hint: "You make them when you walk." },
    { question: "What can travel around the world while staying in one corner?", answer: "stamp", hint: "It goes on an envelope." },
    { question: "What has many teeth but cannot bite?", answer: "comb", hint: "You use it on your hair." },
    { question: "What belongs to you, but other people use it more?", answer: "name", hint: "People say it to get your attention." },
  ];
  const question = makeElement("h3", "emergency-game-question", "");
  const input = document.createElement("input");
  input.className = "emergency-answer-input"; input.type = "text"; input.placeholder = "Your answer..."; input.autocomplete = "off"; input.setAttribute("aria-label", "Your answer");
  const feedback = makeElement("p", "emergency-game-feedback", "Solve the riddle to unlock the next one.");
  const actions = makeElement("div", "emergency-game-actions");
  const check = makeElement("button", "emergency-action-button", "Check answer"); check.type = "button";
  const hint = makeElement("button", "emergency-action-button is-secondary", "Show hint"); hint.type = "button";
  const roundLabel = makeElement("p", "emergency-game-feedback", "Riddle 1");
  let current = null;
  const nextRiddle = () => {
    current = puzzles[round % puzzles.length];
    question.textContent = current.question;
    input.value = ""; input.disabled = false; check.disabled = false; hint.disabled = false;
    roundLabel.textContent = `Riddle ${round + 1} · ${round < 2 ? "Warm-up" : round < 5 ? "Getting trickier" : "Brain stretch"}`;
    feedback.textContent = "Solve it to continue!"; feedback.classList.remove("is-success");
    input.focus();
  };
  check.addEventListener("click", () => {
    const answer = input.value.trim().toLocaleLowerCase().replace(/[.,!?;:]/g, "");
    if (!answer) { feedback.textContent = "Type an answer first."; return; }
    if (answer === current.answer || answer === `a ${current.answer}`) {
      round += 1; feedback.textContent = "Correct! Next riddle coming up… 🧠"; feedback.classList.add("is-success");
      input.disabled = true; check.disabled = true; hint.disabled = true;
      window.setTimeout(() => { if (!activityFinished && activeActivity === "brain" && portal.open && activityStage.contains(question)) nextRiddle(); }, 650);
    } else { feedback.textContent = "Not quite. Try again or use a hint."; feedback.classList.remove("is-success"); }
  });
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") check.click(); });
  hint.addEventListener("click", () => { feedback.textContent = `Hint: ${current.hint}`; });
  actions.append(check, hint); activityStage.append(roundLabel, question, input, actions, feedback);
  addGameTimer(120);
  nextRiddle();
}

function generateMaze(size) {
  const dimension = size * 2 + 1;
  const grid = Array.from({ length: dimension }, () => Array(dimension).fill("#"));
  const visit = (r, c) => {
    grid[r * 2 + 1][c * 2 + 1] = "";
    const directions = [[-1,0],[1,0],[0,-1],[0,1]].sort(() => Math.random() - 0.5);
    directions.forEach(([dr, dc]) => {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size || grid[nr * 2 + 1][nc * 2 + 1] === "") return;
      grid[r * 2 + 1 + dr][c * 2 + 1 + dc] = "";
      visit(nr, nc);
    });
  };
  visit(0, 0);
  grid[1][1] = "S";
  grid[dimension - 2][dimension - 2] = "G";
  return grid;
}

function renderMazeGame() {
  let round = 0;
  let size = 3;
  let layout = null;
  let player = [1, 1];
  const board = makeElement("div", "mini-maze-board");
  const message = makeElement("p", "emergency-game-feedback", "Use the arrow buttons or keyboard arrows to reach the star.");
  const leftControls = makeElement("div", "mini-maze-controls mini-maze-control-column");
  const rightControls = makeElement("div", "mini-maze-controls mini-maze-control-column");
  const roundLabel = makeElement("p", "emergency-game-feedback mini-maze-round", "Maze 1");
  const playArea = makeElement("div", "mini-maze-play-area");
  const directions = [["↑",-1,0],["↓",1,0],["←",0,-1],["→",0,1]];
  const draw = () => {
    board.replaceChildren();
    const dimension = layout.length;
    const cellSize = dimension > 13 ? 29 : dimension > 9 ? 36 : 43;
    Object.assign(board.style, {
      display: "grid",
      gridTemplateColumns: `repeat(${dimension}, ${cellSize}px)`,
      gridTemplateRows: `repeat(${dimension}, ${cellSize}px)`,
      gap: "3px",
      width: "max-content",
      maxWidth: "100%",
      margin: "0 auto",
      padding: "10px",
      boxSizing: "border-box",
      border: "1px solid rgba(239, 91, 127, .42)",
      borderRadius: "12px",
      background: "#100c11",
      boxShadow: "0 8px 24px rgba(0, 0, 0, .28)"
    });
    layout.forEach((row, r) => row.forEach((cell, c) => {
      const isPlayer = player[0] === r && player[1] === c;
      const isGoal = cell === "G";
      const isWall = cell === "#";
      const tile = makeElement(
        "span",
        `mini-maze-cell ${isWall ? "is-wall" : ""}`,
        isPlayer ? "🙂" : isGoal ? "⭐" : ""
      );
      Object.assign(tile.style, {
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: `${cellSize}px`,
        height: `${cellSize}px`,
        minWidth: `${cellSize}px`,
        minHeight: `${cellSize}px`,
        aspectRatio: "1",
        borderRadius: "5px",
        border: isWall ? "1px solid rgba(239, 91, 127, .24)" : "1px solid rgba(255, 225, 220, .1)",
        background: isWall ? "#713047" : "#30202a",
        color: "#fff0e9",
        fontSize: dimension > 13 ? "15px" : "19px",
        lineHeight: "1"
      });
      board.append(tile);
    }));
  };
  const nextMaze = () => {
    if (activityFinished) return;
    round += 1; size = Math.min(7, 3 + Math.floor((round - 1) / 2));
    layout = generateMaze(size); player = [1, 1];
    roundLabel.textContent = `Maze ${round} · ${size} × ${size} challenge`;
    message.textContent = "New maze! Find the star. 🧭"; draw();
  };
  const move = (dr, dc) => {
    if (activityFinished || !layout) return;
    const nr = player[0] + dr, nc = player[1] + dc;
    if (nr < 0 || nr >= layout.length || nc < 0 || nc >= layout.length || layout[nr][nc] === "#") return;
    player = [nr, nc]; draw();
    if (layout[nr][nc] === "G") {
      message.textContent = "Exit found! A harder maze is loading… 🎉";
      window.setTimeout(() => { if (!activityFinished && activityStage.contains(board) && activeActivity === "brain") nextMaze(); }, 500);
    }
  };
  directions.forEach(([label, dr, dc]) => {
    const button = makeElement("button", "emergency-action-button", label);
    button.type = "button";
    button.setAttribute("aria-label", ({"↑":"Move up", "↓":"Move down", "←":"Move left", "→":"Move right"})[label]);
    button.addEventListener("click", () => move(dr, dc));
    (label === "↑" || label === "↓" ? leftControls : rightControls).append(button);
  });
  document.onkeydown = (event) => {
    if (!portal.open || activeActivity !== "brain" || !activityStage.contains(board)) return;
    const moves = { ArrowUp: [-1,0], ArrowDown: [1,0], ArrowLeft: [0,-1], ArrowRight: [0,1] };
    if (moves[event.key]) { event.preventDefault(); move(...moves[event.key]); }
  };
  playArea.append(leftControls, board, rightControls);
  activityStage.append(roundLabel, playArea, message);
  const timer = addGameTimer(120);
  activityStage.insertBefore(timer, roundLabel);
  nextMaze();
}

function renderMatchingGame() {
  let round = 0;
  let pairCount = 3;
  const symbols = ["🍋", "🌙", "🍀", "⭐", "🍓", "🐚", "🌼", "🪐"];
  const board = makeElement("div", "mini-match-board");
  const status = makeElement("p", "emergency-game-feedback", "Find all matching pairs.");
  const roundLabel = makeElement("p", "emergency-game-feedback", "Match 1");
  let values = [], opened = [], matched = new Set(), locked = false;
  const startRound = () => {
    round += 1; pairCount = Math.min(8, 2 + round);
    values = [...symbols.slice(0, pairCount), ...symbols.slice(0, pairCount)].sort(() => Math.random() - 0.5);
    opened = []; matched = new Set(); locked = false; board.replaceChildren();
    board.style.gridTemplateColumns = `repeat(${pairCount > 6 ? 4 : 4}, minmax(48px, 70px))`;
    roundLabel.textContent = `Match ${round} · ${pairCount} pairs`;
    status.textContent = "Find all the pairs to unlock the next round.";
    values.forEach((value, index) => {
      const card = makeElement("button", "mini-match-card", "?"); card.type = "button";
      card.addEventListener("click", () => {
        if (activityFinished || locked || matched.has(index) || opened.includes(index)) return;
        card.textContent = value; card.classList.add("is-open"); opened.push(index);
        if (opened.length === 2) {
          const [a, b] = opened;
          if (values[a] === values[b]) {
            matched.add(a); matched.add(b); opened = [];
            [a,b].forEach(i => board.children[i]?.classList.add("is-matched"));
            status.textContent = `${matched.size / 2} of ${pairCount} pairs found.`;
            if (matched.size === values.length) { status.textContent = "All pairs found! A new round is loading… ✨"; window.setTimeout(() => { if (!activityFinished && activityStage.contains(board) && activeActivity === "brain") startRound(); }, 600); }
          } else {
            locked = true;
            window.setTimeout(() => { [a,b].forEach(i => { const el = board.children[i]; if (el && !matched.has(i)) { el.textContent = "?"; el.classList.remove("is-open"); } }); opened = []; locked = false; }, 650);
          }
        }
      });
      board.append(card);
    });
  };
  activityStage.append(roundLabel, board, status);
  addGameTimer(120);
  startRound();
}

function renderBreathing() {
  const circle = makeElement("div", "breathing-orb");
  const instruction = makeElement("p", "breathing-instruction", "Get comfortable");
  const countdown = makeElement("p", "emergency-countdown", "60");
  activityStage.append(circle, instruction, countdown);

  const phases = [
    { label: "Breathe in", seconds: 4, className: "is-inhale" },
    { label: "Hold", seconds: 4, className: "is-hold" },
    { label: "Breathe out", seconds: 6, className: "is-exhale" },
  ];
  let phaseIndex = 0;
  let phaseRemaining = phases[0].seconds;
  let totalRemaining = 60;

  const updatePhase = () => {
    const phase = phases[phaseIndex];
    instruction.textContent = `${phase.label} · ${phaseRemaining}s`;
    circle.className = `breathing-orb ${phase.className}`;
  };
  updatePhase();

  activityInterval = window.setInterval(() => {
    totalRemaining -= 1;
    phaseRemaining -= 1;
    countdown.textContent = String(totalRemaining);
    if (phaseRemaining <= 0) {
      phaseIndex = (phaseIndex + 1) % phases.length;
      phaseRemaining = phases[phaseIndex].seconds;
      updatePhase();
    } else {
      updatePhase();
    }
    if (totalRemaining <= 0) {
      circle.className = "breathing-orb";
      showActivityFinished();
    }
  }, 1000);
}

function renderEyeRest() {
  const icon = makeElement("div", "eye-rest-icon", "🌿");
  const message = makeElement("p", "eye-rest-message", "Look at something about 20 feet away.");
  const countdown = makeElement("p", "emergency-countdown", "20");
  activityStage.append(icon, message, countdown);
  startCountdown(
    20,
    (remaining) => { countdown.textContent = String(remaining); },
    () => showActivityFinished(),
  );
}

function renderQuickRefresh() {
  addGameTimer(60);
  const steps = [
    "Roll your shoulders slowly.",
    "Stretch your arms overhead.",
    "Stand up and take a few easy steps.",
  ];
  let stepIndex = 0;
  const stepNumber = makeElement("p", "refresh-step-number", "STEP 1 OF 3");
  const instruction = makeElement("h3", "refresh-step-instruction", steps[0]);
  const next = makeElement("button", "emergency-action-button", "Next");
  next.type = "button";
  activityStage.append(stepNumber, instruction, next);

  next.addEventListener("click", () => {
    if (activityFinished) return;
    stepIndex += 1;
    if (stepIndex >= steps.length) {
      instruction.textContent = "You're refreshed. Repeat the gentle stretches until the timer ends.";
      stepNumber.textContent = "REPEAT IF YOU LIKE";
      stepIndex = -1;
      return;
    }
    stepNumber.textContent = `STEP ${stepIndex + 1} OF 3`;
    instruction.textContent = steps[stepIndex];
  });
}

emergencyButton.addEventListener("click", () => {
  if (emergencyButton.disabled || !currentPomodoroSessionId) return;
  const alreadyUsed = localStorage.getItem(EMERGENCY_USED_KEY) === String(currentPomodoroSessionId);
  if (alreadyUsed) {
    syncEmergencyButton();
    return;
  }
  localStorage.setItem(EMERGENCY_USED_KEY, String(currentPomodoroSessionId));
  emergencyActivityCount = 0;
  syncEmergencyButton();
  document.dispatchEvent(new Event("focus-tasks:stop-timer"));
  showPortalHome();
  if (!portal.open) portal.showModal();
});

document.querySelectorAll("[data-feeling]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-feeling]").forEach((item) => {
      const selected = item === button;
      item.classList.toggle("is-selected", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    showRecommendations(button.dataset.feeling);
  });
});

document.getElementById("changeFeelingButton").addEventListener("click", showFeelingStep);

document.getElementById("backToActivities").addEventListener("click", returnToRecommendations);

function closePortal() {
  stopActivityClock();
  activityFinished = false;
  document.onkeydown = null;
  if (portal.open) portal.close();
}

document.getElementById("closeFocusReset").addEventListener("click", closePortal);
document.getElementById("returnToTimer").addEventListener("click", closePortal);
portal.addEventListener("cancel", stopActivityClock);
portal.addEventListener("close", showPortalHome);
syncEmergencyButton();
