import { apiPost } from "./api.js";

const timerDisplay = document.getElementById("timer");
const startBtn = document.getElementById("startBtn");
const resetBtn = document.getElementById("resetBtn");
const modeButtons = document.querySelectorAll("[data-mode]");
const focusMinutesInput = document.getElementById("focusMinutes");
const completionSoundInput = document.getElementById("completionSound");
const timerNotice = document.getElementById("timerNotice");

let savedFocusMinutes = Number(localStorage.getItem("focusMinutes"));
if (
  !Number.isInteger(savedFocusMinutes) ||
  savedFocusMinutes < 1 ||
  savedFocusMinutes > 180
) {
  savedFocusMinutes = 25;
}
focusMinutesInput.value = savedFocusMinutes;
completionSoundInput.checked =
  localStorage.getItem("completionSound") !== "false";

const durations = {
  focus: savedFocusMinutes * 60,
  short: 5 * 60,
  long: 15 * 60,
};

const focusChainRoot = document.getElementById("focusChainRoot");
const focusChainProgress = document.getElementById("focusChainProgress");
const focusChainStages = document.getElementById("focusChainStages");
const focusChainCurrent = document.getElementById("focusChainCurrent");
const createFocusChainBtn = document.getElementById("createFocusChainBtn");
const focusChainDialog = document.getElementById("focusChainDialog");
const focusChainForm = document.getElementById("focusChainForm");
const focusChainMenuBtn = document.getElementById("focusChainMenuBtn");
const focusChainMenu = document.getElementById("focusChainMenu");
const timerSessionLabel = document.getElementById("timerSessionLabel");

const FOCUS_CHAIN_STORAGE_KEY = "distrackingFocusChain";

function buildFocusChainStages(config) {
  const stages = [];

  for (let index = 0; index < config.pomodoroCount; index += 1) {
    stages.push({
      type: "focus",
      mode: "focus",
      label: "Focus",
      durationSeconds: config.focusMinutes * 60,
      pomodoroNumber: index + 1,
    });

    if (index < config.pomodoroCount - 1) {
      stages.push({
        type: "short",
        mode: "short",
        label: "Short Break",
        durationSeconds: config.shortBreakMinutes * 60,
      });
    } else if (config.longBreakEnabled) {
      stages.push({
        type: "long",
        mode: "long",
        label: "Long Break",
        durationSeconds: config.longBreakMinutes * 60,
      });
    }
  }

  return stages;
}

function loadFocusChain() {
  try {
    const stored = JSON.parse(localStorage.getItem(FOCUS_CHAIN_STORAGE_KEY) || "null");
    if (
      !stored ||
      !Number.isInteger(stored.focusMinutes) ||
      !Number.isInteger(stored.pomodoroCount) ||
      !Number.isInteger(stored.shortBreakMinutes) ||
      !Number.isInteger(stored.currentStageIndex)
    ) {
      return null;
    }

    const config = {
      focusMinutes: Math.min(180, Math.max(1, stored.focusMinutes)),
      pomodoroCount: Math.min(12, Math.max(1, stored.pomodoroCount)),
      shortBreakMinutes: Math.min(60, Math.max(1, stored.shortBreakMinutes)),
      longBreakEnabled: Boolean(stored.longBreakEnabled),
      longBreakMinutes: Math.min(90, Math.max(1, Number(stored.longBreakMinutes) || 15)),
    };

    const stages = buildFocusChainStages(config);
    const currentStageIndex = Math.min(stages.length, Math.max(0, stored.currentStageIndex));

    return {
      ...config,
      stages,
      currentStageIndex,
      completed: Boolean(stored.completed) || currentStageIndex >= stages.length,
      sessionIds: Array.isArray(stored.sessionIds)
        ? [...new Set(stored.sessionIds.filter((id) => typeof id === "string" && id))]
        : [],
    };
  } catch (error) {
    console.warn("Could not restore Focus Chain:", error);
    return null;
  }
}

let activeFocusChain = loadFocusChain();

function saveFocusChain() {
  if (!activeFocusChain) {
    localStorage.removeItem(FOCUS_CHAIN_STORAGE_KEY);
    return;
  }

  const {
    focusMinutes,
    pomodoroCount,
    shortBreakMinutes,
    longBreakEnabled,
    longBreakMinutes,
    currentStageIndex,
    completed,
    sessionIds = [],
  } = activeFocusChain;

  localStorage.setItem(
    FOCUS_CHAIN_STORAGE_KEY,
    JSON.stringify({
      focusMinutes,
      pomodoroCount,
      shortBreakMinutes,
      longBreakEnabled,
      longBreakMinutes,
      currentStageIndex,
      completed,
      sessionIds: [...new Set(sessionIds)],
    }),
  );
}

function publishFocusChainReward(data, showModal = true) {
  if (data?.points !== undefined && data.points !== null) {
    document.dispatchEvent(
      new CustomEvent("focus-tasks:points-updated", {
        detail: { points: data.points },
      }),
    );
  }

  if (
    showModal &&
    !data?.guest &&
    Number(data?.earned_points) > 0
  ) {
    document.dispatchEvent(
      new CustomEvent("pomodoro:completion-modal-open", {
        detail: {
          pointsEarned: data.earned_points,
          totalPoints: data.points,
        },
      }),
    );
  }
}

async function claimFocusChainReward({ showModal = true } = {}) {
  if (!activeFocusChain) {
    return { success: true, earned_points: 0, points: null, focus_seconds: 0 };
  }

  const sessionIds = [...new Set(activeFocusChain.sessionIds || [])];
  if (!sessionIds.length) {
    return { success: true, earned_points: 0, points: null, focus_seconds: 0 };
  }

  // The server claims these IDs atomically and ignores already-claimed rows.
  // Keep them in localStorage until the server confirms success.
  const data = await apiPost("/api/pomodoro/focus-chain/reward", {
    session_ids: sessionIds,
  });

  activeFocusChain.sessionIds = [];
  saveFocusChain();
  publishFocusChainReward(data, showModal);
  return data;
}

function getActiveChainStage() {
  if (!activeFocusChain || activeFocusChain.completed) return null;
  return activeFocusChain.stages[activeFocusChain.currentStageIndex] || null;
}

function syncTimerToActiveChainStage() {
  const stage = getActiveChainStage();
  if (!stage) return;

  currentMode = stage.mode;
  durations[stage.mode] = stage.durationSeconds;
  remainingSeconds = stage.durationSeconds;
  totalSeconds = stage.durationSeconds;
  updateDisplay();
}

const FOCUS_CHAIN_ICONS = {
  focus: `<svg viewBox="0 0 48 48" aria-hidden="true">
  <path
    d="
    M10.07,7.02 L7.65,9.04 L6.84,11.46 L3.61,13.88 L2.40,16.30 L2.00,20.34 L3.61,25.59 L5.63,27.61 L8.86,28.41 L9.67,30.83 L10.88,32.05 L16.13,33.66 L20.97,33.26 L22.99,36.08 L25.01,36.89 L26.62,38.50 L27.83,42.54 L28.24,40.52 L26.62,37.29 L27.43,36.89 L29.85,38.10 L31.06,40.93 L30.66,42.94 L31.47,41.33 L31.47,38.50 L36.72,38.91 L39.14,37.70 L40.75,36.08 L41.56,33.66 L44.79,31.24 L44.79,25.99 L45.60,24.78 L45.19,20.74 L42.37,17.11 L42.37,14.69 L41.56,13.07 L39.94,11.46 L38.33,11.06 L35.50,7.83 L31.47,5.81 L27.83,6.21 L25.01,5.00 L22.59,5.81 L20.17,5.00 L16.53,5.00 L12.50,7.02Z
    M22.59,33.66 L25.01,33.66 L26.22,35.68 L25.41,36.08 L23.80,35.28Z
    M41.16,34.47 L37.52,37.70 L32.28,38.10 L28.64,36.89 L26.62,35.68 L25.41,34.06 L30.26,33.26 L31.47,32.45 L37.12,32.05 L38.73,33.26 L40.75,33.66Z
    M16.13,20.34 L20.57,19.94 L21.38,20.74 L19.36,23.17 L19.36,25.18 L22.18,27.20 L21.38,28.82 L18.15,28.82 L17.34,28.01 L16.94,25.59 L13.71,23.17Z
    M11.69,7.42 L13.71,9.04 L14.11,10.65 L15.32,11.86 L14.51,13.07 L14.51,14.69 L15.72,17.11 L10.07,18.32 L8.46,17.51 L7.65,16.30 L8.06,17.51 L6.84,19.13 L6.84,20.74 L8.46,22.36 L9.67,21.95 L8.46,21.95 L7.25,20.34 L7.25,18.72 L8.06,17.92 L10.88,18.72 L14.92,17.51 L16.13,18.72 L16.13,19.53 L12.90,23.17 L11.28,23.57 L10.07,24.78 L9.27,27.20 L8.06,27.61 L6.84,27.20 L3.61,23.17 L3.21,16.30 L4.02,14.69 L6.84,12.27 L9.27,12.27 L10.88,13.88 L10.48,12.67 L8.06,11.86 L7.65,10.65 L10.07,7.83Z
    M13.30,7.02 L15.72,5.81 L18.55,5.40 L20.97,6.61 L20.17,8.63 L23.39,5.81 L26.62,6.21 L28.24,7.83 L29.45,11.46 L29.05,11.86 L25.82,11.86 L24.20,9.84 L25.41,12.27 L23.39,14.69 L20.17,14.69 L18.55,13.88 L20.57,15.09 L20.97,17.11 L24.61,17.51 L22.18,17.51 L20.97,16.71 L20.57,15.50 L24.20,14.69 L25.41,13.48 L25.82,11.86 L33.49,12.27 L35.50,15.50 L34.29,17.51 L32.28,17.92 L35.50,17.51 L39.14,19.53 L39.94,21.95 L38.73,24.38 L38.73,26.80 L40.35,28.82 L41.16,28.82 L39.14,27.20 L38.73,25.99 L40.35,22.36 L39.54,19.53 L38.33,18.32 L35.10,17.11 L35.50,14.28 L33.49,11.86 L30.26,11.46 L29.05,10.25 L28.64,7.02 L31.47,6.61 L34.70,8.23 L37.52,11.06 L38.33,14.28 L38.33,11.86 L39.14,11.46 L41.56,13.88 L41.96,16.71 L40.35,17.51 L42.37,17.92 L43.98,19.53 L45.19,22.76 L44.79,24.78 L43.58,25.99 L41.56,25.59 L44.39,27.20 L44.39,30.03 L43.58,31.24 L41.16,32.85 L39.94,32.85 L37.52,31.24 L35.91,28.41 L33.49,28.01 L34.70,28.01 L36.31,29.62 L36.72,31.24 L35.91,32.05 L31.47,31.64 L30.26,30.43 L29.45,28.01 L31.87,24.78 L29.85,26.39 L29.05,28.41 L29.85,30.83 L31.06,32.05 L28.64,33.26 L24.20,33.26 L23.80,32.45 L25.82,30.83 L26.62,29.22 L26.62,24.78 L28.24,22.76 L26.62,23.97 L25.01,23.17 L22.99,23.57 L24.61,23.17 L26.22,24.78 L26.22,28.41 L24.20,31.24 L19.36,32.85 L16.13,32.85 L11.28,31.24 L9.67,28.82 L9.67,27.20 L11.69,23.97 L13.71,23.57 L16.53,25.99 L16.53,28.01 L14.11,28.82 L13.30,28.01 L14.92,29.22 L16.94,28.01 L18.15,29.22 L20.17,29.62 L22.18,28.41 L22.18,27.20 L22.99,26.39 L20.97,26.39 L19.76,25.18 L19.76,23.57 L22.18,20.74 L25.01,19.53 L27.83,19.13 L31.06,19.94 L33.49,21.95 L33.89,23.57 L35.10,24.78 L36.31,24.78 L35.50,24.78 L34.29,23.57 L33.49,21.55 L31.87,19.94 L29.05,19.13 L28.24,18.32 L28.24,17.11 L31.47,14.69 L28.24,16.71 L27.43,19.13 L25.01,19.13 L22.59,20.34 L20.57,19.53 L16.53,19.94 L16.53,17.92 L14.92,14.69 L14.92,12.67 L16.13,11.06 L17.74,10.25 L20.97,11.06 L19.76,10.25 L16.94,10.25 L15.32,11.46 L13.71,9.04Z
    "
    fill="currentColor"
    fill-rule="evenodd"
  />
</svg>`,
  short: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 17h25v11a12 12 0 0 1-12 12h-1A12 12 0 0 1 9 28V17Z"/><path d="M34 20h4a5 5 0 0 1 0 10h-4M7 44h31"/></svg>`,
  long: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 22V14a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v8"/><path d="M7 22h34a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4Z"/><path d="M9 37v5M39 37v5M14 16h20"/></svg>`,
};

function updateFocusChainUI() {
  if (!focusChainRoot || !createFocusChainBtn) return;

  const hasChain = Boolean(activeFocusChain);
  focusChainRoot.hidden = !hasChain;
  createFocusChainBtn.hidden = hasChain;

  if (!hasChain) {
    focusChainMenu.hidden = true;
    focusChainMenuBtn.setAttribute("aria-expanded", "false");
    return;
  }

  const currentStage = getActiveChainStage();
  focusChainCurrent.textContent = currentStage ? currentStage.label : "Completed";
  focusChainCurrent.classList.toggle("is-completed", !currentStage);

  if (timerSessionLabel) {
    timerSessionLabel.textContent = currentStage
      ? currentStage.type === "focus"
        ? `Pomodoro ${currentStage.pomodoroNumber} / ${activeFocusChain.pomodoroCount}`
        : currentStage.label
      : "Focus Chain completed";
  }

  const currentIndex = activeFocusChain.currentStageIndex;
  const stageCount = activeFocusChain.stages.length;
  focusChainProgress.style.setProperty("--stage-count", stageCount);
  focusChainStages.style.setProperty("--stage-count", stageCount);

  focusChainProgress.innerHTML = activeFocusChain.stages
    .map((stage, index) => {
      const state = activeFocusChain.completed || index < currentIndex
        ? "completed"
        : index === currentIndex
          ? "current"
          : "upcoming";
      return `<span class="focus-chain-segment ${state}" role="listitem" aria-label="${stage.label} ${state}"></span>`;
    })
    .join("");

  focusChainStages.innerHTML = activeFocusChain.stages
    .map((stage, index) => {
      const state = activeFocusChain.completed || index < currentIndex
        ? "completed"
        : index === currentIndex
          ? "current"
          : "upcoming";
      const stepName = stage.type === "focus"
        ? `Pomodoro ${stage.pomodoroNumber}`
        : stage.label;
      return `<span class="focus-chain-stage ${state}" title="${stepName}" aria-label="${stepName}, ${state}">${FOCUS_CHAIN_ICONS[stage.type]}</span>`;
    })
    .join("");
}

function openFocusChainDialog(editing = false) {
  const error = document.getElementById("focusChainFormError");
  error.hidden = true;
  error.textContent = "";

  document.getElementById("focusChainDialogTitle").textContent =
    editing ? "Edit Focus Chain" : "Create Focus Chain";

  document.getElementById("chainFocusMinutes").value =
    activeFocusChain?.focusMinutes ?? savedFocusMinutes;
  document.getElementById("chainPomodoroCount").value =
    activeFocusChain?.pomodoroCount ?? 4;
  document.getElementById("chainShortBreakMinutes").value =
    activeFocusChain?.shortBreakMinutes ?? 5;
  document.getElementById("chainLongBreakEnabled").checked =
    activeFocusChain?.longBreakEnabled ?? false;
  document.getElementById("chainLongBreakMinutes").value =
    activeFocusChain?.longBreakMinutes ?? 15;

  const enabled = document.getElementById("chainLongBreakEnabled").checked;
  const longBreakInput = document.getElementById("chainLongBreakMinutes");
  document.getElementById("chainLongBreakField").hidden = !enabled;
  longBreakInput.disabled = !enabled;

  // Once a Focus Chain has started, the duration of its current stage is fixed.
  // Future stages can still be configured without changing the live timer.
  const hasStartedSession = Boolean(timerSession);
  const currentStage = activeFocusChain?.stages?.[activeFocusChain.currentStageIndex];
  const focusInput = document.getElementById("chainFocusMinutes");
  const shortBreakInput = document.getElementById("chainShortBreakMinutes");
  const longBreakToggle = document.getElementById("chainLongBreakEnabled");

  focusInput.disabled = hasStartedSession && currentStage?.mode === "focus";
  shortBreakInput.disabled = hasStartedSession && currentStage?.mode === "short";
  longBreakInput.disabled = !enabled || (hasStartedSession && currentStage?.mode === "long");
  longBreakToggle.disabled = hasStartedSession && currentStage?.mode === "long";

  let lockNote = document.getElementById("focusChainEditLockNote");
  if (!lockNote) {
    lockNote = document.createElement("p");
    lockNote.id = "focusChainEditLockNote";
    lockNote.className = "focus-chain-form-error";
    lockNote.setAttribute("role", "status");
    document.querySelector(".focus-chain-form-grid")?.after(lockNote);
  }
  lockNote.hidden = !hasStartedSession;
  lockNote.textContent = hasStartedSession
    ? "The current Pomodoro or break duration is locked. Changes apply to upcoming stages only."
    : "";

  focusChainDialog.showModal();
}

async function advanceFocusChain(completedSession) {
  if (!activeFocusChain) return false;

  const completedStage = activeFocusChain.stages[activeFocusChain.currentStageIndex];
  if (!completedStage || completedStage.mode !== completedSession.mode) return false;

  if (completedStage.type === "focus" && completedSession.mode === "focus") {
    activeFocusChain.sessionIds = activeFocusChain.sessionIds || [];
    if (!activeFocusChain.sessionIds.includes(completedSession.id)) {
      activeFocusChain.sessionIds.push(completedSession.id);
      saveFocusChain();
    }
  }

  activeFocusChain.currentStageIndex += 1;
  activeFocusChain.completed =
    activeFocusChain.currentStageIndex >= activeFocusChain.stages.length;
  saveFocusChain();

  if (activeFocusChain.completed) {
    remainingSeconds = 0;
    totalSeconds = Math.max(1, completedSession.duration_seconds || 1);
    currentMode = "focus";
    startBtn.textContent = "Start Again";
    updateFocusChainUI();
    updateDisplay();

    // Full-chain reward is paid only here, never after each Pomodoro.
    const reward = await claimFocusChainReward({ showModal: true });
    showCompletionNotice(
      reward.earned_points > 0
        ? `Focus Chain completed. You earned ${reward.earned_points} points for your focus time.`
        : "Focus Chain completed. Great work!",
    );
    return true;
  }

  const nextStage = getActiveChainStage();
  currentMode = nextStage.mode;
  durations[nextStage.mode] = nextStage.durationSeconds;
  remainingSeconds = nextStage.durationSeconds;
  totalSeconds = nextStage.durationSeconds;
  startBtn.textContent = "Start";
  updateFocusChainUI();
  updateDisplay();
  showCompletionNotice(`${completedStage.label} completed. Next: ${nextStage.label}.`);
  return true;
}

let currentMode = "focus";
let activeQuestFocusSeconds = null;
let remainingSeconds = durations[currentMode];
let totalSeconds = remainingSeconds;
let interval = null;
let timerSession = null;
let sessionAnchorMs = null;
let lastHeartbeatMs = 0;
let completionPending = false;
let lastCountdownTickSecond = null;

function updateDisplay() {
  const minutes = Math.floor(remainingSeconds / 60);

  const seconds = remainingSeconds % 60;

  timerDisplay.textContent =
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  const percent = (remainingSeconds / totalSeconds) * 100;
  document.querySelector(".timer").style.setProperty("--progress", percent);
}

function getFocusDuration() {
  const chainStage = getActiveChainStage();
  if (activeFocusChain && chainStage?.mode === "focus") {
    return chainStage.durationSeconds;
  }
  return activeQuestFocusSeconds ?? durations.focus;
}

document.addEventListener("quest:focus-duration-changed", (event) => {
  const minutes = event.detail.focusDuration;

  activeQuestFocusSeconds =
    Number.isInteger(minutes) && minutes >= 1 && minutes <= 180
      ? minutes * 60
      : null;

  if (timerSession || currentMode !== "focus") return;

  remainingSeconds = getFocusDuration();
  totalSeconds = remainingSeconds;
  updateDisplay();
});

function stopTimer() {
  clearInterval(interval);
  interval = null;
  startBtn.textContent = "Start";
}

document.addEventListener("focus-tasks:stop-timer", async () => {
  console.log("Emergency Button: timer pause requested");

  if (!timerSession || timerSession.status !== "running") {
    console.log("No running timer session found.");
    return;
  }

  stopTimer();

  try {
    const data = await apiPost("/api/pomodoro/pause", {
      session_id: timerSession.id,
    });

    applySession(data.session);
    console.log("Timer paused successfully.");
  } catch (error) {
    console.error("Emergency pause failed:", error);

    showCompletionNotice(error.message);

    if (timerSession?.status === "running") {
      startTicker();
    }
  }
});

function applySession(session) {
  const previousSessionId = timerSession?.id;
  timerSession = session;
  if (session?.id !== previousSessionId) lastCountdownTickSecond = null;
  document.dispatchEvent(new CustomEvent("pomodoro:session-updated", {
    detail: { sessionId: session?.id ?? null, status: session?.status ?? null, mode: session?.mode ?? null },
  }));

  const isFocusMode =
    session?.mode === "focus" && session?.status === "running";

  document.body.classList.toggle("focus-mode", isFocusMode);

  document.dispatchEvent(
    new CustomEvent("pomodoro:focus-mode", {
      detail: { active: isFocusMode },
    }),
  );

  if (!session) return;
  currentMode = session.mode;
  modeButtons.forEach((button) =>
    button.classList.toggle("selected", button.dataset.mode === currentMode),
  );
  totalSeconds = session.duration_seconds;
  remainingSeconds = session.remaining_seconds;
  sessionAnchorMs = session.status === "running" ? Date.now() : null;
  lastHeartbeatMs = Date.now();
  startBtn.textContent = session.status === "running" ? "Pause" : "Resume";
  const questPanel = document.getElementById("topPanelContent");
  if (session.quest_id === null) {
    delete questPanel.dataset.activeQuestId;
  } else {
    questPanel.dataset.activeQuestId = String(session.quest_id);
  }
  document.dispatchEvent(
    new CustomEvent("pomodoro:quest-session-state", {
      detail: { questId: session.quest_id },
    }),
  );

  if (timerSessionLabel) {
    const stage = getActiveChainStage();
    timerSessionLabel.textContent = stage
      ? stage.type === "focus"
        ? `Pomodoro ${stage.pomodoroNumber} / ${activeFocusChain.pomodoroCount}`
        : stage.label
      : "Focus session";
  }
  updateFocusChainUI();
  updateDisplay();
}

function timerTick() {
  if (!timerSession || timerSession.status !== "running") return;
  const elapsedSinceCheckpoint = Math.floor(
    (Date.now() - sessionAnchorMs) / 1000,
  );
  remainingSeconds = Math.max(
    0,
    timerSession.remaining_seconds - elapsedSinceCheckpoint,
  );
  updateDisplay();

  if (Date.now() - lastHeartbeatMs >= 5000) {
    lastHeartbeatMs = Date.now();
    const heartbeatSessionId = timerSession.id;
    apiPost("/api/pomodoro/heartbeat", { session_id: timerSession.id })
      .then((data) => {
        if (
          !completionPending &&
          timerSession &&
          timerSession.id === heartbeatSessionId
        ) {
          applySession(data.session);
        }
      })
      .catch((error) => {
        if (
          !completionPending &&
          timerSession &&
          timerSession.id === heartbeatSessionId &&
          error.data &&
          error.data.session
        ) {
          applySession(error.data.session);
        } else console.error("Timer heartbeat failed:", error);
      });
  }

  if (remainingSeconds > 0 && remainingSeconds <= 3) {
    if (lastCountdownTickSecond !== remainingSeconds) {
      lastCountdownTickSecond = remainingSeconds;
      playCountdownTick();
    }
  } else if (remainingSeconds > 3) {
    lastCountdownTickSecond = null;
  }

  if (remainingSeconds <= 0 && !completionPending) finishSession();
}

function startTicker() {
  clearInterval(interval);
  interval = setInterval(timerTick, 250);
  startBtn.textContent = "Pause";
}

async function finishSession() {
  if (!timerSession || completionPending) return;
  completionPending = true;
  stopTimer();

  try {
    const completedSession = timerSession;
    const activeStage = getActiveChainStage();
    const deferReward = Boolean(
      activeFocusChain &&
      completedSession.mode === "focus" &&
      activeStage?.mode === "focus",
    );

    const data = await apiPost("/api/pomodoro/complete", {
      session_id: completedSession.id,
      defer_reward: deferReward,
    });

    timerSession = null;
    document.dispatchEvent(new CustomEvent("pomodoro:session-updated", { detail: { sessionId: null, status: null, mode: null } }));
    sessionAnchorMs = null;
    lastCountdownTickSecond = null;
    document.body.classList.remove("focus-mode");
    document.dispatchEvent(
      new CustomEvent("pomodoro:focus-mode", { detail: { active: false } }),
    );
    timerNotice.hidden = true;

    // Three short ticks happen at 3, 2 and 1 seconds; then this chime
    // finishes before the UI advances to the next chain stage.
    await playCompletionSound();

    if (completedSession.mode === "focus") {
      (data.new_achievements || []).forEach((achievementId) => {
        window.dispatchEvent(
          new CustomEvent("achievement:unlocked", { detail: achievementId }),
        );
      });

      // Standalone Pomodoros retain their normal award, but never open the
      // per-Pomodoro "points earned" modal. Focus Chain awards are deferred.
      if (!deferReward && data.points !== undefined && data.points !== null) {
        document.dispatchEvent(
          new CustomEvent("focus-tasks:points-updated", {
            detail: { points: data.points },
          }),
        );
      }

      if (completedSession.quest_id !== null) {
        const questUpdate = new CustomEvent(
          "pomodoro:quest-session-completed",
          {
            detail: { questId: completedSession.quest_id, completion: null },
          },
        );
        document.dispatchEvent(questUpdate);
        await questUpdate.detail.completion;
      }
    } else if (!activeFocusChain) {
      alert("Break is over. Ready to focus again?");
    }

    const chainAdvanced = await advanceFocusChain(completedSession);
    if (!chainAdvanced) {
      remainingSeconds =
        currentMode === "focus" ? getFocusDuration() : durations[currentMode];
      totalSeconds = remainingSeconds;
      updateDisplay();
    }

    // Automatically start the next Focus Chain stage.
    if (chainAdvanced && activeFocusChain && !activeFocusChain.completed) {
      // Let the completion chime finish before starting the next stage.
      if (completionSoundInput.checked) {
        await new Promise((resolve) => setTimeout(resolve, 550));
      }

      await startTimer();
    }

    if (timerSessionLabel && !activeFocusChain) {
      timerSessionLabel.textContent = "Focus session";
    }
  } catch (error) {
    if (error.data && error.data.session) {
      applySession(error.data.session);
      if (error.data.session.status === "running") startTicker();
    } else {
      showCompletionNotice(error.message || "Could not finish this timer session.");
    }
  } finally {
    completionPending = false;
  }
}

async function resetTimer({ preserveFocusTime = Boolean(activeFocusChain) } = {}) {
  stopTimer();

  if (timerSession) {
    try {
      if (timerSession.status === "running") {
        const paused = await apiPost("/api/pomodoro/pause", {
          session_id: timerSession.id,
        });
        applySession(paused.session);
      }

      const endingSession = timerSession;
      if (
        preserveFocusTime &&
        activeFocusChain &&
        endingSession.mode === "focus" &&
        Number(endingSession.elapsed_seconds) > 0
      ) {
        activeFocusChain.sessionIds = activeFocusChain.sessionIds || [];
        if (!activeFocusChain.sessionIds.includes(endingSession.id)) {
          activeFocusChain.sessionIds.push(endingSession.id);
          saveFocusChain();
        }
      }

      await apiPost("/api/pomodoro/reset", { session_id: endingSession.id });
    } catch (error) {
      showCompletionNotice(`Could not reset the timer: ${error.message}`);
      if (timerSession?.status === "running") startTicker();
      return;
    }
  }

  timerSession = null;
  document.dispatchEvent(new CustomEvent("pomodoro:session-updated", { detail: { sessionId: null, status: null, mode: null } }));
  sessionAnchorMs = null;
  lastCountdownTickSecond = null;
  timerNotice.hidden = true;
  remainingSeconds =
    currentMode === "focus" ? getFocusDuration() : durations[currentMode];
  totalSeconds = remainingSeconds;
  updateDisplay();
  document.body.classList.remove("focus-mode");
  document.dispatchEvent(
    new CustomEvent("pomodoro:focus-mode", { detail: { active: false } }),
  );
  document.querySelector(".timer").style.setProperty("--progress", 100);
}


focusMinutesInput.addEventListener("change", () => {
  const minutes = Math.max(
    1,
    Math.min(180, Math.round(Number(focusMinutesInput.value) || 25)),
  );
  focusMinutesInput.value = minutes;
  durations.focus = minutes * 60;
  localStorage.setItem("focusMinutes", String(minutes));
  if (currentMode === "focus") resetTimer();
});

completionSoundInput.addEventListener("change", () => {
  localStorage.setItem("completionSound", String(completionSoundInput.checked));
  if (completionSoundInput.checked) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioContext = audioContext || new AudioContextClass();
      if (audioContext.state === "suspended")
        audioContext.resume().catch(() => {});
    }
  }
});

// FOCUS CHAIN CONTROLS

createFocusChainBtn?.addEventListener("click", () => openFocusChainDialog(false));

document.getElementById("closeFocusChainDialog")?.addEventListener("click", () => {
  focusChainDialog.close();
});
document.getElementById("cancelFocusChainBtn")?.addEventListener("click", () => {
  focusChainDialog.close();
});

document.getElementById("chainLongBreakEnabled")?.addEventListener("change", (event) => {
  const field = document.getElementById("chainLongBreakField");
  const input = document.getElementById("chainLongBreakMinutes");
  field.hidden = !event.target.checked;
  input.disabled = !event.target.checked;
});

focusChainForm?.addEventListener("submit", (event) => {
  event.preventDefault();

  const error = document.getElementById("focusChainFormError");
  error.hidden = true;
  error.textContent = "";

  const config = {
    focusMinutes: Number(document.getElementById("chainFocusMinutes").value),
    pomodoroCount: Number(document.getElementById("chainPomodoroCount").value),
    shortBreakMinutes: Number(document.getElementById("chainShortBreakMinutes").value),
    longBreakEnabled: document.getElementById("chainLongBreakEnabled").checked,
    longBreakMinutes: Number(document.getElementById("chainLongBreakMinutes").value),
  };

  const valid =
    Number.isInteger(config.focusMinutes) && config.focusMinutes >= 1 && config.focusMinutes <= 180 &&
    Number.isInteger(config.pomodoroCount) && config.pomodoroCount >= 1 && config.pomodoroCount <= 12 &&
    Number.isInteger(config.shortBreakMinutes) && config.shortBreakMinutes >= 1 && config.shortBreakMinutes <= 60 &&
    (!config.longBreakEnabled ||
      (Number.isInteger(config.longBreakMinutes) && config.longBreakMinutes >= 1 && config.longBreakMinutes <= 90));

  if (!valid) {
    error.textContent = "Check the duration and Pomodoro count values.";
    error.hidden = false;
    return;
  }

  const editingExistingChain = Boolean(activeFocusChain);
  const existingSession = timerSession;
  const previousChain = activeFocusChain;
  const previousIndex = editingExistingChain
    ? previousChain.currentStageIndex
    : 0;
  const previousCurrentStage = editingExistingChain
    ? previousChain.stages[previousIndex]
    : null;

  // Do not let an edit remove the stage the user is currently on.
  const currentPomodoroNumber = previousCurrentStage?.pomodoroNumber || 1;
  const minimumPomodoros = previousCurrentStage?.type === "short"
    ? currentPomodoroNumber + 1
    : currentPomodoroNumber;
  if (editingExistingChain && config.pomodoroCount < minimumPomodoros) {
    error.textContent = `This chain is already at ${previousCurrentStage?.label || "its current stage"}. Keep at least ${minimumPomodoros} Pomodoros to preserve the current progress.`;
    error.hidden = false;
    return;
  }

  const rebuiltStages = buildFocusChainStages(config);
  let nextStages = rebuiltStages;
  let nextStageIndex = 0;

  if (editingExistingChain) {
    nextStageIndex = Math.min(previousIndex, rebuiltStages.length - 1);
    // Preserve completed stages and the in-progress stage; apply new settings
    // to the stages that have not started yet.
    nextStages = [
      ...previousChain.stages.slice(0, nextStageIndex),
      ...(previousCurrentStage ? [previousCurrentStage] : []),
      ...rebuiltStages.slice(nextStageIndex + 1),
    ];
  }

  activeFocusChain = {
    ...config,
    stages: nextStages,
    currentStageIndex: nextStageIndex,
    completed: false,
    sessionIds: previousChain?.sessionIds || [],
  };

  durations.focus = config.focusMinutes * 60;
  durations.short = config.shortBreakMinutes * 60;
  durations.long = config.longBreakMinutes * 60;
  focusMinutesInput.value = String(config.focusMinutes);
  localStorage.setItem("focusMinutes", String(config.focusMinutes));
  savedFocusMinutes = config.focusMinutes;

  saveFocusChain();
  // Keep the current running/paused session and its exact remaining time.
  // The edited settings apply only to stages that have not started yet.
  if (!existingSession) syncTimerToActiveChainStage();
  updateFocusChainUI();

  const currentStage = getActiveChainStage();
  if (timerSessionLabel) {
    timerSessionLabel.textContent = currentStage
      ? currentStage.type === "focus"
        ? `Pomodoro ${currentStage.pomodoroNumber} / ${config.pomodoroCount}`
        : currentStage.label
      : "Focus Chain completed";
  }

  focusChainDialog.close();
});

focusChainMenuBtn?.addEventListener("click", (event) => {
  event.stopPropagation();
  const willOpen = focusChainMenu.hidden;
  focusChainMenu.hidden = !willOpen;
  focusChainMenuBtn.setAttribute("aria-expanded", String(willOpen));
});

async function finishFocusChainEarly() {
  if (!activeFocusChain) return;
  if (
    !window.confirm(
      "Finish this Focus Chain and claim points for all focus time you completed?",
    )
  ) return;

  stopTimer();
  try {
    if (timerSession?.status === "running") {
      const paused = await apiPost("/api/pomodoro/pause", {
        session_id: timerSession.id,
      });
      applySession(paused.session);
    }

    if (timerSession) {
      const endingSession = timerSession;
      const hasPartialFocus =
        endingSession.mode === "focus" &&
        Number(endingSession.elapsed_seconds) > 0;

      if (hasPartialFocus) {
        activeFocusChain.sessionIds = activeFocusChain.sessionIds || [];
        if (!activeFocusChain.sessionIds.includes(endingSession.id)) {
          activeFocusChain.sessionIds.push(endingSession.id);
          saveFocusChain();
        }
        // reward_focus_chain will mark this paused session as claimed/cancelled.
      } else {
        await apiPost("/api/pomodoro/reset", {
          session_id: endingSession.id,
        });
      }
    }

    const reward = await claimFocusChainReward({ showModal: true });

    timerSession = null;
    document.dispatchEvent(new CustomEvent("pomodoro:session-updated", { detail: { sessionId: null, status: null, mode: null } }));
    sessionAnchorMs = null;
    lastCountdownTickSecond = null;
    activeFocusChain = null;
    saveFocusChain();

    durations.focus = savedFocusMinutes * 60;
    durations.short = 5 * 60;
    durations.long = 15 * 60;
    currentMode = "focus";
    remainingSeconds = durations.focus;
    totalSeconds = remainingSeconds;
    focusMinutesInput.value = String(savedFocusMinutes);
    if (timerSessionLabel) timerSessionLabel.textContent = "Focus session";

    document.body.classList.remove("focus-mode");
    document.dispatchEvent(
      new CustomEvent("pomodoro:focus-mode", { detail: { active: false } }),
    );
    updateFocusChainUI();
    updateDisplay();

    showCompletionNotice(
      reward.earned_points > 0
        ? `Focus Chain ended. You earned ${reward.earned_points} points for ${Math.floor(reward.focus_seconds / 60)} minutes of focus.`
        : "Focus Chain ended. No focus time was available to claim.",
    );
  } catch (error) {
    showCompletionNotice(error.message || "Could not finish the Focus Chain.");
    if (timerSession?.status === "running") startTicker();
  }
}


function showFocusChainEditConfirmation() {
  let dialog = document.getElementById("focusChainEditConfirmDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "focusChainEditConfirmDialog";
    dialog.className = "focus-chain-confirm-dialog";
    dialog.innerHTML = `
      <div class="focus-chain-confirm-content">
        <button type="button" class="focus-chain-confirm-close" aria-label="Close">×</button>
        <div class="focus-chain-confirm-icon" aria-hidden="true">✦</div>
        <p class="focus-chain-confirm-eyebrow">CUSTOMIZE YOUR SESSION</p>
        <h2>Edit Focus Chain?</h2>
        <p class="focus-chain-confirm-description">Your current Pomodoro or break will remain unchanged.</p>
        <div class="focus-chain-confirm-rules">
          <p><span aria-hidden="true">🔒</span> Current stage stays locked.</p>
          <p><span aria-hidden="true">◷</span> Changes apply to upcoming stages only.</p>
          <p><span aria-hidden="true">✓</span> Your current timer will be preserved.</p>
        </div>
        <div class="focus-chain-confirm-actions">
          <button type="button" class="focus-chain-confirm-cancel">Cancel</button>
          <button type="button" class="focus-chain-confirm-continue">Continue</button>
        </div>
      </div>`;
    document.body.appendChild(dialog);

    const close = () => dialog.close();
    dialog.querySelector(".focus-chain-confirm-close")?.addEventListener("click", close);
    dialog.querySelector(".focus-chain-confirm-cancel")?.addEventListener("click", close);
    dialog.querySelector(".focus-chain-confirm-continue")?.addEventListener("click", () => {
      dialog.close();
      openFocusChainDialog(true);
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close();
    });
  }
  if (!dialog.open) dialog.showModal();
}

focusChainMenu?.addEventListener("click", async (event) => {
  const action = event.target.closest("[data-chain-action]")?.dataset.chainAction;
  if (!action) return;

  focusChainMenu.hidden = true;
  focusChainMenuBtn.setAttribute("aria-expanded", "false");

  if (action === "finish") {
    await finishFocusChainEarly();
    return;
  }

  if (action === "edit") {
    // Ask for confirmation only while the Pomodoro is actively running.
    // If it is paused or has not started, open the editor directly.
    if (timerSession?.status === "running") {
      showFocusChainEditConfirmation();
    } else {
      openFocusChainDialog(true);
    }
    return;
  }

  if (action === "delete") {
    if (!window.confirm("Delete this Focus Chain?")) return;

    if (timerSession) await resetTimer({ preserveFocusTime: false });
    activeFocusChain = null;
    saveFocusChain();

    durations.focus = savedFocusMinutes * 60;
    durations.short = 5 * 60;
    durations.long = 15 * 60;
    currentMode = "focus";
    remainingSeconds = durations.focus;
    totalSeconds = remainingSeconds;
    focusMinutesInput.value = String(savedFocusMinutes);
    if (timerSessionLabel) timerSessionLabel.textContent = "Focus session";

    updateFocusChainUI();
    updateDisplay();
    timerNotice.hidden = true;
  }
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".focus-chain-menu-wrap") && focusChainMenu) {
    focusChainMenu.hidden = true;
    focusChainMenuBtn?.setAttribute("aria-expanded", "false");
  }
});

// Restore the saved chain's next stage when the page is opened again.
if (activeFocusChain) {
  durations.focus = activeFocusChain.focusMinutes * 60;
  durations.short = activeFocusChain.shortBreakMinutes * 60;
  durations.long = activeFocusChain.longBreakMinutes * 60;
  focusMinutesInput.value = String(activeFocusChain.focusMinutes);
  syncTimerToActiveChainStage();
}
updateFocusChainUI();

let audioContext = null;

function showCompletionNotice(message) {
  timerNotice.textContent = message;
  timerNotice.hidden = false;
}

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  audioContext = audioContext || new AudioContextClass();
  return audioContext;
}

function playCountdownTick() {
  if (!completionSoundInput.checked) return;
  const context = getAudioContext();
  if (!context) return;

  const play = () => {
    const startAt = context.currentTime;
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(1150, startAt);
    volume.gain.setValueAtTime(0.0001, startAt);
    volume.gain.exponentialRampToValueAtTime(0.035, startAt + 0.004);
    volume.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.055);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + 0.06);
  };

  if (context.state === "suspended") context.resume().then(play).catch(() => {});
  else play();
}

function playCompletionSound() {
  if (!completionSoundInput.checked) return Promise.resolve();
  const context = getAudioContext();
  if (!context) return Promise.resolve();

  const playChime = () => new Promise((resolve) => {
    const startAt = context.currentTime + 0.025;
    [660, 880].forEach((frequency, index) => {
      const noteAt = startAt + index * 0.25;
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, noteAt);
      volume.gain.exponentialRampToValueAtTime(0.06, noteAt + 0.03);
      volume.gain.exponentialRampToValueAtTime(0.0001, noteAt + 0.22);
      oscillator.connect(volume);
      volume.connect(context.destination);
      oscillator.start(noteAt);
      oscillator.stop(noteAt + 0.23);
    });
    window.setTimeout(resolve, 650);
  });

  if (context.state === "suspended") {
    return context.resume().then(playChime).catch(() => {});
  }
  return playChime();
}

async function startTimer() {
  if (activeFocusChain && !timerSession) {
    if (activeFocusChain.completed) {
      activeFocusChain.currentStageIndex = 0;
      activeFocusChain.completed = false;
      saveFocusChain();
      syncTimerToActiveChainStage();
      timerNotice.hidden = true;
    } else {
      const stage = getActiveChainStage();
      if (stage) {
        currentMode = stage.mode;
        durations[stage.mode] = stage.durationSeconds;
        if (remainingSeconds <= 0 || totalSeconds !== stage.durationSeconds) {
          remainingSeconds = stage.durationSeconds;
          totalSeconds = stage.durationSeconds;
          updateDisplay();
        }
      }
    }
  }

  if (timerSession && timerSession.status === "running") {
    stopTimer();
    try {
      applySession(
        (await apiPost("/api/pomodoro/pause", { session_id: timerSession.id }))
          .session,
      );
    } catch (error) {
      showCompletionNotice(error.message);
    }
    return;
  }
  if (completionSoundInput.checked) {
    const context = getAudioContext();
    if (context && context.state === "suspended") {
      // Create/resume the context directly from the Start click so later
      // countdown ticks and the chime are not blocked by autoplay policy.
      context.resume().catch(() => {});
    }
  }
  try {
    if (timerSession && timerSession.status === "paused") {
      applySession(
        (await apiPost("/api/pomodoro/resume", { session_id: timerSession.id }))
          .session,
      );
    } else {
      const data = await apiPost("/api/pomodoro/start", {
        mode: currentMode,
        duration_seconds: durations[currentMode],
        quest_id:
          currentMode === "focus"
            ? document.getElementById("topPanelContent").dataset
                .activeQuestId || null
            : null,
      });
      applySession(data.session);
    }
    if (timerSessionLabel && activeFocusChain) {
      const stage = getActiveChainStage();
      timerSessionLabel.textContent = stage
        ? stage.type === "focus"
          ? `Pomodoro ${stage.pomodoroNumber} / ${activeFocusChain.pomodoroCount}`
          : stage.label
        : "Focus Chain completed";
    }
    timerNotice.hidden = true;
    startTicker();
  } catch (error) {
    if (error.data && error.data.session) applySession(error.data.session);
    showCompletionNotice(error.message);
  }
}

modeButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    await resetTimer();
    currentMode = button.dataset.mode;

    modeButtons.forEach((item) => {
      item.classList.remove("selected");
    });

    button.classList.add("selected");
    remainingSeconds =
      currentMode === "focus" ? getFocusDuration() : durations[currentMode];

    totalSeconds = remainingSeconds;
    updateDisplay();
  });
});

startBtn.addEventListener("click", startTimer);
resetBtn.addEventListener("click", resetTimer);

fetch("/api/pomodoro/session")
  .then((response) => response.json())
  .then((data) => {
    if (data.session) {
      applySession(data.session);
      if (data.session.status === "running") startTicker();
    }
  })
  .catch((error) => console.error("Could not restore timer session:", error));

window.addEventListener("pagehide", () => {
  if (!timerSession || timerSession.status !== "running") return;
  const body = new Blob([JSON.stringify({ session_id: timerSession.id })], {
    type: "application/json",
  });
  navigator.sendBeacon("/api/pomodoro/pause", body);
});

updateDisplay();
