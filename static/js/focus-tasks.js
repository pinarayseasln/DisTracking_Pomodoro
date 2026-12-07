const focusResetScreen = document.getElementById("focusResetScreen");
const lostFocusBtn = document.getElementById("lostFocusBtn");

const taskChoiceStep = document.getElementById("taskChoiceStep");
const taskSuggestionsStep = document.getElementById("taskSuggestionsStep");
const taskResultStep = document.getElementById("taskResultStep");

const taskSuggestionsGrid = document.getElementById("taskSuggestionsGrid");
const taskSuggestionsError = document.getElementById("taskSuggestionsError");
const taskFlowError = document.getElementById("taskFlowError");
const taskCompleteMessage = document.getElementById("taskCompleteMessage");
const taskGameArea = document.getElementById("taskGameArea");

let lastRiddleIndex = -1;
let selectedReason = null;
let selectedMaxDuration = 3;
let currentRecommendedTask = null;
let riddleTimerInterval = null;

function stopRiddleTimer() {
  if (riddleTimerInterval !== null) {
    clearInterval(riddleTimerInterval);
    riddleTimerInterval = null;
  }
}

function renderRecommendedTaskGame(task) {
  stopRiddleTimer();

  taskGameArea.replaceChildren();
  taskGameArea.hidden = true;

  if (task.game_type !== "riddle") return;

  const riddles = [
    {
      question: "What has keys but cannot open locks?",
      answers: ["piano", "a piano"],
      answer: "A piano",
      hint: "You can play music on it.",
    },
    {
      question: "What gets wetter the more it dries?",
      answers: ["towel", "a towel"],
      answer: "A towel",
      hint: "You probably use it after taking a shower.",
    },
    {
      question: "What has a face and two hands but no arms or legs?",
      answers: ["clock", "a clock"],
      answer: "A clock",
      hint: "You can find one on a wall.",
    },
  ];

  let nextIndex = Math.floor(Math.random() * riddles.length);

  if (riddles.length > 1 && nextIndex === lastRiddleIndex) {
    nextIndex = (nextIndex + 1) % riddles.length;
  }

  lastRiddleIndex = nextIndex;

  const riddle = riddles[nextIndex];
  let remainingSeconds = selectedMaxDuration * 60;

  const heading = document.createElement("h3");
  heading.className = "task-game-heading";
  heading.textContent = "🧩 Quick Riddle";

  const timer = document.createElement("div");
  timer.className = "task-game-timer";

  const question = document.createElement("p");
  question.className = "task-game-question";
  question.textContent = riddle.question;

  const label = document.createElement("label");
  label.className = "task-game-label";
  label.textContent = "Your answer";

  const answerInput = document.createElement("input");
  answerInput.type = "text";
  answerInput.className = "task-game-input";
  answerInput.placeholder = "Type your answer...";
  answerInput.autocomplete = "off";
  answerInput.setAttribute("aria-label", "Your answer");

  const actions = document.createElement("div");
  actions.className = "task-game-actions";

  const checkButton = document.createElement("button");
  checkButton.type = "button";
  checkButton.className = "task-game-button";
  checkButton.textContent = "Check answer";

  const hintButton = document.createElement("button");
  hintButton.type = "button";
  hintButton.className = "task-game-button task-game-button-secondary";
  hintButton.textContent = "💡 Show hint";

  const revealButton = document.createElement("button");
  revealButton.type = "button";
  revealButton.className = "task-game-button task-game-button-secondary";
  revealButton.textContent = "Reveal answer";

  const feedback = document.createElement("p");
  feedback.className = "task-game-feedback";
  feedback.setAttribute("role", "status");
  feedback.setAttribute("aria-live", "polite");

  const answer = document.createElement("div");
  answer.className = "task-game-answer";
  answer.hidden = true;

  function updateTimer() {
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    timer.textContent = `⏳ Time remaining: ${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  function revealAnswer(message) {
    if (!answer.hidden) return;

    stopRiddleTimer();

    answer.textContent = `The answer is: ${riddle.answer} 🎉`;
    answer.hidden = false;

    answerInput.disabled = true;
    checkButton.disabled = true;
    hintButton.disabled = true;
    revealButton.disabled = true;
    revealButton.textContent = "Answer revealed";

    feedback.textContent = message;
    feedback.className = "task-game-feedback is-correct";

    document.getElementById("completeTaskBtn").disabled = false;
  }

  function checkAnswer() {
    if (!answer.hidden) return;

    const userAnswer = answerInput.value
      .trim()
      .toLocaleLowerCase("en")
      .replace(/[.,!?;:]/g, "")
      .replace(/\s+/g, " ");

    if (!userAnswer) {
      feedback.textContent = "Write an answer first!";
      feedback.className = "task-game-feedback";
      return;
    }

    const isCorrect = riddle.answers.includes(userAnswer);

    if (isCorrect) {
      feedback.textContent =
        "Correct! 🎉 You solved it. The answer will be revealed when time ends.";
      feedback.className = "task-game-feedback is-correct";
    } else {
      feedback.textContent = "Not quite! Try again or use a hint.";
      feedback.className = "task-game-feedback";
    }
  }

  checkButton.addEventListener("click", checkAnswer);

  answerInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      checkAnswer();
    }
  });

  hintButton.addEventListener("click", () => {
    feedback.textContent = `Hint: ${riddle.hint}`;
    feedback.className = "task-game-feedback";
  });

  revealButton.addEventListener("click", () => {
    revealAnswer("Here's the answer! Great job taking a break.");
  });

  actions.append(checkButton, hintButton, revealButton);

  taskGameArea.append(
    heading,
    timer,
    question,
    label,
    answerInput,
    actions,
    feedback,
    answer,
  );

  taskGameArea.hidden = false;

  updateTimer();

  riddleTimerInterval = window.setInterval(() => {
    remainingSeconds--;

    updateTimer();

    if (remainingSeconds <= 0) {
      revealAnswer("Time is up! Here's the answer.");
    }
  }, 1000);
}

const REASON_CONFIG = {
  distracted: {
    label: "YOUR ATTENTION IS DRIFTING",
    intro: "Let's gently bring your attention somewhere else.",
    categories: [
      "cognitive_mini_games",
      "sensory_reset",
      "creative_breaks",
      "physical_reset",
    ],
  },
  mentally_tired: {
    label: "MENTALLY TIRED",
    intro: "Let's give your mind some room to breathe.",
    categories: ["mindfulness_relaxation", "sensory_reset", "creative_breaks"],
  },
  physically_tired: {
    label: "PHYSICALLY TIRED",
    intro: "Let's help your body relax and recharge.",
    categories: ["physical_reset", "mindfulness_relaxation", "sensory_reset"],
  },

  bored: {
    label: "FEELING BORED",
    intro: "Let's add something fun to your break!",
    categories: ["dance_movement", "creative_breaks", "cognitive_mini_games"],
  },

  studying_too_long: {
    label: "STUDYING FOR TOO LONG",
    intro: "You've earned a change of pace. Let's refresh!",
    categories: [
      "mindfulness_relaxation",
      "dance_movement",
      "physical_reset",
      "sensory_reset",
      "creative_breaks",
    ],
  },
  other: {
    label: "A LITTLE RESET",
    intro: "Here are a few different ways to refresh.",
    categories: [
      "cognitive_mini_games",
      "physical_reset",
      "creative_breaks",
      "sensory_reset",
      "mindfulness_relaxation",
    ],
  },
};

const CATEGORY_ICONS = {
  cognitive_mini_games: "🧩",
  physical_reset: "💪",
  dance_movement: "💃",
  creative_breaks: "🎨",
  sensory_reset: "🌿",
  mindfulness_relaxation: "🧘",
};

function resetFocusResetScreens() {
  stopRiddleTimer();

  selectedReason = null;
  selectedMaxDuration = 3;
  currentRecommendedTask = null;

  taskChoiceStep.hidden = false;
  taskSuggestionsStep.hidden = true;
  taskResultStep.hidden = true;

  taskFlowError.hidden = true;
  taskSuggestionsError.hidden = true;
  taskCompleteMessage.hidden = true;

  taskSuggestionsGrid.replaceChildren();
  taskGameArea.replaceChildren();
  taskGameArea.hidden = true;

  document.querySelectorAll("[data-feeling]").forEach((option) => {
    option.classList.remove("is-selected");
    option.setAttribute("aria-pressed", "false");
  });

  document.querySelectorAll("[data-reset-duration]").forEach((option) => {
    const selected = Number(option.dataset.resetDuration) === 3;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-pressed", String(selected));
  });
}

function returnToReasonSelection() {
  stopRiddleTimer();

  taskChoiceStep.hidden = false;
  taskSuggestionsStep.hidden = true;
  taskResultStep.hidden = true;

  taskSuggestionsGrid.replaceChildren();
  taskGameArea.replaceChildren();
  taskGameArea.hidden = true;

  taskFlowError.hidden = true;
  taskSuggestionsError.hidden = true;
  taskCompleteMessage.hidden = true;

  selectedReason = null;
  currentRecommendedTask = null;

  document.querySelectorAll("[data-feeling]").forEach((option) => {
    option.classList.remove("is-selected");
    option.setAttribute("aria-pressed", "false");
  });
}

function createSuggestionCard(task, category) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "task-suggestion-card";

  const icon = document.createElement("span");
  icon.className = "task-suggestion-icon";
  icon.textContent = CATEGORY_ICONS[category.id] || "✨";

  const categoryLabel = document.createElement("span");
  categoryLabel.className = "task-suggestion-category";
  categoryLabel.textContent = category.name;

  const title = document.createElement("strong");
  title.className = "task-suggestion-title";
  title.textContent = task.title;

  const description = document.createElement("span");
  description.className = "task-suggestion-description";
  description.textContent = task.description;

  const meta = document.createElement("span");
  meta.className = "task-suggestion-meta";
  meta.textContent = `${task.duration} min · +${task.xp} XP`;

  card.append(icon, categoryLabel, title, description, meta);

  card.addEventListener("click", () => {
    openSuggestedTask(task, category.name);
  });

  return card;
}

function openSuggestedTask(task, categoryName) {
  stopRiddleTimer();

  currentRecommendedTask = task;

  document.getElementById("recommendedCategory").textContent = categoryName;
  document.getElementById("recommendedTitle").textContent = task.title;
  document.getElementById("recommendedDescription").textContent =
    task.description;

  const duration =
    task.game_type === "riddle" ? selectedMaxDuration : task.duration;

  document.getElementById("recommendedDuration").textContent =
    `${duration} min`;

  document.getElementById("recommendedXp").textContent = `+${task.xp} XP`;

  const completeButton = document.getElementById("completeTaskBtn");
  completeButton.disabled = false;
  completeButton.textContent = "Finish break & earn XP";

  document.getElementById("tryAnotherTaskBtn").textContent =
    "← Back to activities";

  document.getElementById("chooseTaskAgainBtn").textContent =
    "Choose another reason";

  taskCompleteMessage.hidden = true;

  renderRecommendedTaskGame(task);

  taskChoiceStep.hidden = true;
  taskSuggestionsStep.hidden = true;
  taskResultStep.hidden = false;
}

async function requestTaskSuggestions() {
  taskFlowError.hidden = true;
  taskSuggestionsError.hidden = true;

  if (!selectedReason || !REASON_CONFIG[selectedReason]) {
    taskFlowError.textContent = "Please choose a reason first.";
    taskFlowError.hidden = false;
    return;
  }

  const button = document.getElementById("getTaskBtn");
  button.disabled = true;
  button.textContent = "Finding your reset...";

  try {
    const response = await fetch("/api/tasks");
    const payload = await response.json();

    if (!response.ok || !Array.isArray(payload.categories)) {
      throw new Error("Could not load the activity library.");
    }

    const config = REASON_CONFIG[selectedReason];

    const orderedCategories = config.categories
      .map((id) => payload.categories.find((category) => category.id === id))
      .filter(Boolean);

    const suggestions = [];
    const usedIds = new Set();

    // Prefer one activity from each relevant category.
    for (const category of orderedCategories) {
      const candidates = category.tasks.filter(
        (task) =>
          Number(task.duration) <= selectedMaxDuration && !usedIds.has(task.id),
      );

      if (!candidates.length) continue;

      const task = candidates[Math.floor(Math.random() * candidates.length)];

      suggestions.push({ task, category });
      usedIds.add(task.id);

      if (suggestions.length === 3) break;
    }

    // Fill any remaining slots with other suitable tasks.
    if (suggestions.length < 3) {
      const remaining = [];

      for (const category of orderedCategories) {
        for (const task of category.tasks) {
          if (
            Number(task.duration) <= selectedMaxDuration &&
            !usedIds.has(task.id)
          ) {
            remaining.push({ task, category });
          }
        }
      }

      remaining.sort(() => Math.random() - 0.5);

      for (const item of remaining) {
        if (suggestions.length >= 3) break;

        suggestions.push(item);
        usedIds.add(item.task.id);
      }
    }

    if (!suggestions.length) {
      throw new Error("No activities fit this duration. Try a longer break.");
    }

    document.getElementById("suggestionsReasonLabel").textContent =
      config.label;

    document.getElementById("suggestionsIntro").textContent = config.intro;

    taskSuggestionsGrid.replaceChildren();

    suggestions.forEach(({ task, category }) => {
      taskSuggestionsGrid.append(createSuggestionCard(task, category));
    });

    taskChoiceStep.hidden = true;
    taskResultStep.hidden = true;
    taskSuggestionsStep.hidden = false;
  } catch (error) {
    taskFlowError.textContent = error.message;
    taskFlowError.hidden = false;
  } finally {
    button.disabled = false;
    button.innerHTML = 'Find my reset <span aria-hidden="true">→</span>';
  }
}

// Emergency Button opens the modal.
lostFocusBtn.addEventListener("click", () => {
  document.dispatchEvent(new Event("focus-tasks:stop-timer"));

  resetFocusResetScreens();
  focusResetScreen.showModal();
});

// Close modal.
document.getElementById("closeFocusReset").addEventListener("click", () => {
  stopRiddleTimer();
  focusResetScreen.close();
});

document.getElementById("returnToTimer").addEventListener("click", () => {
  stopRiddleTimer();
  focusResetScreen.close();
});

focusResetScreen.addEventListener("cancel", () => {
  stopRiddleTimer();
});

// Select reason.
document.querySelectorAll("[data-feeling]").forEach((option) => {
  option.addEventListener("click", () => {
    selectedReason = option.dataset.feeling;

    document.querySelectorAll("[data-feeling]").forEach((item) => {
      item.classList.remove("is-selected");
      item.setAttribute("aria-pressed", "false");
    });

    option.classList.add("is-selected");
    option.setAttribute("aria-pressed", "true");
  });
});

// Select break duration.
document.querySelectorAll("[data-reset-duration]").forEach((option) => {
  option.addEventListener("click", () => {
    selectedMaxDuration = Number(option.dataset.resetDuration);

    document.querySelectorAll("[data-reset-duration]").forEach((item) => {
      item.classList.remove("is-selected");
      item.setAttribute("aria-pressed", "false");
    });

    option.classList.add("is-selected");
    option.setAttribute("aria-pressed", "true");
  });
});

// First screen -> suggestions.
document.getElementById("getTaskBtn").addEventListener("click", () => {
  requestTaskSuggestions();
});

// Suggestions -> reason selection.
document.getElementById("changeReasonBtn").addEventListener("click", () => {
  returnToReasonSelection();
});

// Activity -> suggestions.
document.getElementById("tryAnotherTaskBtn").addEventListener("click", () => {
  stopRiddleTimer();

  taskResultStep.hidden = true;
  taskSuggestionsStep.hidden = false;
  taskCompleteMessage.hidden = true;

  taskGameArea.replaceChildren();
  taskGameArea.hidden = true;
});

// Activity -> reason selection.
document.getElementById("chooseTaskAgainBtn").addEventListener("click", () => {
  returnToReasonSelection();
});

// Complete activity and award XP.
document
  .getElementById("completeTaskBtn")
  .addEventListener("click", async (event) => {
    if (!currentRecommendedTask) return;

    const button = event.currentTarget;
    if (button.disabled) return;

    stopRiddleTimer();

    button.disabled = true;
    button.textContent = "Saving...";
    taskCompleteMessage.hidden = true;

    try {
      const response = await fetch("/api/tasks/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_id: currentRecommendedTask.id,
        }),
      });

      const payload = await response.json();

      if (!response.ok || !payload.success) {
        throw new Error(payload.error || "Could not save this activity.");
      }

      document.dispatchEvent(
        new CustomEvent("focus-tasks:points-updated", {
          detail: { points: payload.points },
        }),
      );

      (payload.new_achievements || []).forEach((achievementId) => {
        window.dispatchEvent(
          new CustomEvent("achievement:unlocked", {
            detail: achievementId,
          }),
        );
      });

      button.textContent = "Completed ✓";

      taskCompleteMessage.textContent = `You earned ${payload.earned_xp} XP. Nice work!`;

      taskCompleteMessage.hidden = false;
    } catch (error) {
      button.disabled = false;
      button.textContent = "Finish break & earn XP";

      taskCompleteMessage.textContent = error.message;
      taskCompleteMessage.hidden = false;
    }
  });
