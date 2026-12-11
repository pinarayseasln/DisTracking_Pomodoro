// ===== Site theme =====

function applySiteTheme(theme, save = true) {
  document.body.dataset.theme = theme;

  const darkThemes = [
    "woods",
    "neon",
    "burgundy",
    "billiard-lounge",
    "camping-in-the-forest",
    "death-flower",
    "iron-man",
    "jinx-ekko",
    "joker",
    "metro-tunnel",
    "northern-lights",
    "optimus",
    "purple-dream",
    "ghost",
    "spiderman",
    "thomas-shelby",
    "ying-yang",
  ];

  document.body.dataset.cityMode = darkThemes.includes(theme)
    ? "dark"
    : "light";

  if (save) {
    localStorage.setItem("disTheme", theme);
  }
}

let ownedThemes = new Set(["neon"]);

fetch("/api/market/catalog")
  .then((response) => response.json())
  .then((data) => {
    ownedThemes = new Set(data.themes || []);

    const savedTheme = localStorage.getItem("disTheme");
    const themeToApply = ownedThemes.has(savedTheme)
      ? savedTheme
      : ownedThemes.has("neon")
        ? "neon"
        : "woods";

    applySiteTheme(themeToApply);
  })
  .catch((error) => {
    console.error("Theme loading failed:", error);
    applySiteTheme("neon", false);
  });

const topPanelContent = document.getElementById("topPanelContent");

topPanelContent.addEventListener("click", (event) => {
  if (event.target.closest("[data-buy-theme]")) return;
  const themeButton = event.target.closest("[data-theme-choice]");
  if (!themeButton || !event.currentTarget.contains(themeButton)) return;

const selectedTheme = themeButton.dataset.themeChoice;
const isMarketPreview = themeButton.closest('[data-market-panel="themes"]');

// Market cards are previews only. Never save an unpurchased preview.
if (isMarketPreview) {
  applySiteTheme(selectedTheme, false);

  topPanelContent.querySelectorAll(".theme-card").forEach((card) => {
    const isSelected = card.dataset.themeChoice === selectedTheme;
    card.classList.toggle("selected", isSelected);

    const label = card.querySelector("small");
    if (label) {
      label.textContent = isSelected ? "Previewing" : "Preview theme";
    }
  });

  return;
}

// Outside the market, only owned themes can be activated permanently.
fetch("/api/market/catalog")
  .then((response) => response.json())
  .then((data) => {
    ownedThemes = new Set(data.themes || []);

    if (!ownedThemes.has(selectedTheme)) {
      restoreSavedTheme();
      return;
    }

    applySiteTheme(selectedTheme, true);
  })
  .catch((error) => {
    console.error("Theme activation failed:", error);
    restoreSavedTheme();
  });
});

function restoreSavedTheme() {
  const savedTheme = localStorage.getItem("disTheme");
  const themeToRestore = ownedThemes.has(savedTheme)
    ? savedTheme
    : ownedThemes.has("neon")
      ? "neon"
      : "woods";

  applySiteTheme(themeToRestore, false);
}

// Market'ten başka bir panele geçerken
document.addEventListener("navigation:panel-open", (event) => {
  if (event.detail.panelName !== "market") {
    restoreSavedTheme();
  }
});

// Market açıkken başka panele veya aynı market butonuna tıklayınca
document.querySelectorAll(".nav-action").forEach((button) => {
  button.addEventListener("click", () => {
    if (document.getElementById("topPanel")?.dataset.panel === "market") {
      restoreSavedTheme();
    }
  });
});

// Market panelini X ile kapatınca
document.getElementById("closeTopPanel")?.addEventListener("click", () => {
  restoreSavedTheme();
});

// Panel boşluğa tıklanarak kapatıldığında temayı geri yükle
document.addEventListener("click", (event) => {
  const topPanel = document.getElementById("topPanel");

  if (
    topPanel?.dataset.panel === "market" &&
    !event.target.closest("#topPanel") &&
    !event.target.closest(".nav-action")
  ) {
    restoreSavedTheme();
  }
});
