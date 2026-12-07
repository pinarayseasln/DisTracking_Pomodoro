const PROFILE_AVATAR_FILES = [
  "avatar_002.png",
  "avatar_003.png",
  "avatar_004.png",
  "avatar_006.png",
  "avatar_007.png",
  "avatar_010.png",
  "avatar_011.png",
  "avatar_012.png",
  "avatar_013.png",
  "avatar_014.png",
  "avatar_015.png",
  "avatar_016.png",
  "avatar_017.png",
  "avatar_018.png",
  "avatar_019.png",
  "avatar_020.png",
  "avatar_021.png",
  "avatar_022.png",
  "avatar_023.png",
  "avatar_024.png",
  "avatar_025.png",
  "avatar_026.png",
  "avatar_027.png",
  "avatar_028.png",
  "avatar_029.png",
  "avatar_030.png",
  "avatar_031(1).png",
  "avatar_032.png",
  "avatar_037.png",
  "avatar_038.png",
  "avatar_040.png",
  "avatar_04_sage_hijab(1).png",
  "avatar_05_burgundy_hijab(1).png",
  "avatar_hijabi_woman.png",
  "avatar_masculine.png",
  "avatar_shaved_sides_man.png",
  "avatar_shaved_sides_man_redesigned(1).png",
  "avatar_straight_hair_woman.png",
];

const MALE_AVATAR_FILES = new Set([
  "avatar_002.png",
  "avatar_003.png",
  "avatar_004.png",
  "avatar_006.png",
  "avatar_013.png",
  "avatar_014.png",
  "avatar_015.png",
  "avatar_016.png",
  "avatar_017.png",
  "avatar_018.png",
  "avatar_025.png",
  "avatar_027.png",
  "avatar_029.png",
  "avatar_031(1).png",
  "avatar_032.png",
  "avatar_038.png",
  "avatar_shaved_sides_man.png",
  "avatar_shaved_sides_man_redesigned(1).png",
]);

const profileAvatarPath = (id) => {
  const match = /^avatar-(\d+)$/.exec(id || "");
  const index = match ? Number(match[1]) - 1 : -1;
  return index >= 0 && index < PROFILE_AVATAR_FILES.length
    ? `/static/DisTracking_Avatar_Collection/${encodeURIComponent(PROFILE_AVATAR_FILES[index])}`
    : "";
};

const topPanelContent = document.getElementById("topPanelContent");

// =====================================
// ACHIEVEMENT UNLOCK ANIMATION
// =====================================

const achievementStyle = document.createElement("style");

achievementStyle.textContent = `
.achievement-unlock-overlay {
    position: fixed;
    inset: 0;
    z-index: 999999;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(5, 5, 9, 0.88);
    backdrop-filter: blur(9px);
    opacity: 0;
    transition: opacity .35s ease;
}

.achievement-unlock-overlay.visible {
    opacity: 1;
}

.achievement-unlock-card {
    position: relative;
    width: min(440px, 90vw);
    padding: 38px 30px;
    text-align: center;
    color: #f8ead0;
    background: linear-gradient(145deg, #29231e, #111116 70%);
    border: 1px solid rgba(218, 177, 99, .65);
    border-radius: 22px;
    box-shadow: 0 0 70px rgba(218, 177, 99, .18);
    transform: scale(.75) translateY(35px);
    transition: transform .55s cubic-bezier(.2,.8,.2,1);
    overflow: hidden;
}

.achievement-unlock-overlay.visible .achievement-unlock-card {
    transform: scale(1) translateY(0);
}

.achievement-unlock-label {
    color: #e4bd75;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 4px;
    margin-bottom: 22px;
}

.achievement-unlock-image-wrap {
    position: relative;
    width: 180px;
    height: 180px;
    margin: 0 auto 20px;
    display: grid;
    place-items: center;
}

.achievement-unlock-glow {
    position: absolute;
    inset: 12px;
    border-radius: 50%;
    background: rgba(226, 180, 92, .2);
    filter: blur(28px);
    animation: achievementGlow 2s ease-in-out infinite alternate;
}

.achievement-unlock-image {
    position: relative;
    z-index: 1;
    width: 100%;
    height: 100%;
    object-fit: contain;
    opacity: 0;
    transform: scale(.35) rotate(-18deg);
    animation: achievementReveal .8s .15s forwards cubic-bezier(.2,.8,.2,1);
    filter: drop-shadow(0 0 18px rgba(232, 190, 105, .5));
}

.achievement-unlock-title {
    color: #f1d294;
    font-family: inherit;
    font-size: 30px;
    margin: 8px 0;
}

.achievement-unlock-description {
    color: #c6bba9;
    font-size: 14px;
    line-height: 1.6;
    margin: 10px auto 24px;
    max-width: 300px;
}

.achievement-unlock-button {
    border: 1px solid #d5ad69;
    border-radius: 30px;
    padding: 11px 34px;
    color: #211a12;
    background: linear-gradient(135deg, #f0d49a, #bd8b43);
    font-weight: 800;
    cursor: pointer;
    transition: transform .2s, filter .2s;
}

.achievement-unlock-button:hover {
    transform: translateY(-2px);
    filter: brightness(1.12);
}

.achievement-unlock-spark {
    position: absolute;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #f5d58d;
    box-shadow: 0 0 12px #f5d58d;
    animation: achievementSpark 2.5s infinite ease-in-out;
}

@keyframes achievementReveal {
    0% { opacity: 0; transform: scale(.35) rotate(-18deg); }
    70% { opacity: 1; transform: scale(1.12) rotate(5deg); }
    100% { opacity: 1; transform: scale(1) rotate(0); }
}

@keyframes achievementGlow {
    from { transform: scale(.8); opacity: .5; }
    to { transform: scale(1.25); opacity: 1; }
}

@keyframes achievementSpark {
    0%, 100% { opacity: 0; transform: translateY(15px) scale(.4); }
    50% { opacity: 1; transform: translateY(-15px) scale(1.3); }
}

@media (max-width: 480px) {
    .achievement-unlock-card {
        padding: 30px 20px;
    }
    .achievement-unlock-title {
        font-size: 25px;
    }
}
`;

document.head.appendChild(achievementStyle);

let achievementQueue = [];
let achievementShowing = false;

async function showAchievementUnlocked(achievement) {
  if (!achievement) return;

  let item = achievement;

  // If only an achievement ID was supplied, retrieve its details.
  if (typeof achievement === "string") {
    try {
      const response = await fetch("/api/achievements");
      const data = await response.json();

      item = data.achievements?.find((entry) => entry.id === achievement);
    } catch (error) {
      console.error("Could not load achievement:", error);
      return;
    }
  }

  if (!item?.image) return;

  achievementQueue.push(item);

  if (!achievementShowing) {
    displayNextAchievement();
  }
}

function displayNextAchievement() {
  const item = achievementQueue.shift();

  if (!item) {
    achievementShowing = false;
    return;
  }

  achievementShowing = true;

  const overlay = document.createElement("div");
  overlay.className = "achievement-unlock-overlay";

  const card = document.createElement("div");
  card.className = "achievement-unlock-card";

  const label = document.createElement("div");
  label.className = "achievement-unlock-label";
  label.textContent = "✦ ACHIEVEMENT UNLOCKED ✦";

  const imageWrap = document.createElement("div");
  imageWrap.className = "achievement-unlock-image-wrap";

  const glow = document.createElement("div");
  glow.className = "achievement-unlock-glow";

  const image = document.createElement("img");
  image.className = "achievement-unlock-image";
  image.src = `/static/emblems/${encodeURIComponent(item.image)}`;
  image.alt = item.name || "Achievement emblem";

  imageWrap.append(glow, image);

  // Decorative particles
  for (let i = 0; i < 14; i++) {
    const spark = document.createElement("span");
    spark.className = "achievement-unlock-spark";
    spark.style.left = `${8 + Math.random() * 84}%`;
    spark.style.top = `${10 + Math.random() * 80}%`;
    spark.style.animationDelay = `${Math.random() * 2}s`;
    card.append(spark);
  }

  const title = document.createElement("h2");
  title.className = "achievement-unlock-title";
  title.textContent = item.name || "New Achievement";

  const description = document.createElement("p");
  description.className = "achievement-unlock-description";
  description.textContent = item.description || "";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "achievement-unlock-button";
  button.textContent = "Continue";

  const close = () => {
    overlay.classList.remove("visible");

    setTimeout(() => {
      overlay.remove();
      displayNextAchievement();
    }, 350);
  };

  button.addEventListener("click", close);

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });

  card.append(label, imageWrap, title, description, button);
  overlay.append(card);
  document.body.appendChild(overlay);

  requestAnimationFrame(() => {
    overlay.classList.add("visible");
  });
}

// Other scripts can announce a newly unlocked achievement.
window.addEventListener("achievement:unlocked", (event) => {
  showAchievementUnlocked(event.detail);
});

document.addEventListener("navigation:panel-open", async (event) => {
  const { panelName, panel } = event.detail;

  if (panelName === "themes") {
    const currentTheme = document.body.dataset.theme;

    const themeResponse = await fetch("/api/market/catalog");
    const themeData = await themeResponse.json();
    const ownedThemes = new Set(themeData.themes || ["woods"]);
    const themes = [
      { id: "woods", name: "Whispering Woods", image: "whispering-woods.png" },
      { id: "neon", name: "Neon Afterglow", image: "neon-afterglow.png" },
      { id: "sakura-coast", name: "Sakura Coast", image: "sakura-coast.png" },
      { id: "burgundy", name: "Burgundy Royale", image: "burgundy-royale.png" },

      {
        id: "billiard-lounge",
        name: "Billiard Lounge",
        image: "Billiard Lounge.png",
      },
      {
        id: "camping-in-the-forest",
        name: "Camping in the Forest",
        image: "Camping in the forest.png",
      },
      {
        id: "clear-terrain",
        name: "Clear Terrain",
        image: "Clear Terrain.jpeg",
      },
      { id: "cozy-room", name: "Cozy Room", image: "Cozy Room.png" },
      {
        id: "dawn-sailboat",
        name: "Dawn Sailboat",
        image: "Dawn Sailboat.png",
      },
      { id: "death-flower", name: "Death Flower", image: "Death Flower.jpeg" },
      {
        id: "faithful-love",
        name: "Faithful Love",
        image: "Faithful Love.jpeg",
      },

      {
        id: "howls-castle",
        name: "Howl's Moving Castle",
        image: "Howl's Moving Castle.jpeg",
      },
      {
        id: "infinite-valley",
        name: "Infinite Valley",
        image: "infinite valley.png",
      },
      { id: "iron-man", name: "Iron Man", image: "Iron Man.jpeg" },
      {
        id: "japan-streets",
        name: "Japan Streets",
        image: "Japan Streets.png",
      },
      { id: "jinx-ekko", name: "Jinx & Ekko", image: "jinx & Ekko .jpeg" },
      { id: "joker", name: "Joker", image: "Joker.jpeg" },
      { id: "golden-hour", name: "Golden Hour", image: "Golden Hour.png" },
      {
        id: "lake-alps",
        name: "Lake of the Alps",
        image: "Lake of the Alps.png",
      },
      {
        id: "lavender-villa",
        name: "Lavender Villa",
        image: "Lavender Villa.png",
      },
      { id: "mcqueen", name: "McQueen", image: "McQueen.jpeg" },
      { id: "metro-tunnel", name: "Metro Tunnel", image: "Metro Tunnel.png" },
      {
        id: "northern-lights",
        name: "Northern Lights",
        image: "northern lights.jpeg",
      },
      { id: "on-the-lake", name: "On the Lake", image: "On the Lake.jpeg" },
      { id: "optimus", name: "Optimus", image: "Optimus.jpeg" },
      { id: "porsche", name: "Porsche", image: "Porsche.jpeg" },
      { id: "purple-dream", name: "Purple Dream", image: "Purple Dream.jpeg" },
      { id: "roman-ruins", name: "Roman Ruins", image: "Roman Ruins.png" },
      {
        id: "seaside-vista",
        name: "Seaside Vista",
        image: "Seaside vista.jpeg",
      },
      {
        id: "ghost",
        name: "Simon 'Ghost' Riley",
        image: "Simon 'Ghost' Riley.jpeg",
      },
      { id: "spiderman", name: "Spiderman", image: "Spiderman.jpeg" },
      {
        id: "sunset-alps",
        name: "Sunset of Alps",
        image: "Sunset of the Alps.png",
      },
      {
        id: "place-born",
        name: "The Place Where I was Born",
        image: "The Place Where I was Born.jpeg",
      },
      {
        id: "thomas-shelby",
        name: "Thomas Shelby",
        image: "Thomas Shelby.jpeg",
      },
      {
        id: "tulip-twilight",
        name: "Tulip Twilight",
        image: "Tulip Twilight.jpeg",
      },
      { id: "ying-yang", name: "Ying & Yang", image: "Ying & Yang.jpeg" },
    ];

    topPanelContent.innerHTML = `
        <div class="theme-grid">
            ${themes
              .filter((theme) => ownedThemes.has(theme.id))
              .map(
                (theme) => `
                <button
                    type="button"
                   class="theme-card ${currentTheme === theme.id ? "selected" : ""} ${ownedThemes.has(theme.id) ? "" : "locked"}"
                   ${ownedThemes.has(theme.id) ? "" : "disabled"}
                    data-theme-choice="${theme.id}"
                >
                    <img
                        src="/static/backgrounds/${theme.image}"
                        alt="${theme.name}"
                    >
                    <span>${theme.name}</span>
                    <small>${!ownedThemes.has(theme.id) ? "🔒 Locked · Buy in Market" : currentTheme === theme.id ? "Currently selected" : "Select theme"}</small>
                </button>
            `,
              )
              .join("")}
        </div>
    `;
  } else if (panelName === "todo") {
    topPanelContent.innerHTML = `
        <div class="todo-panel">
            <form id="todoForm" class="todo-form">
                <input
                    type="text"
                    id="todoInput"
                    placeholder="What needs to get done?"
                    maxlength="100"
                    required
                >

                <div class="pomodoro-goal-field">
                   <label for="requiredPomodoros">Pomodoros Required</label>
                  <select id="requiredPomodoros" required>
                  ${Array.from(
                    { length: 10 },
                    (_, i) =>
                      `<option value="${i + 1}">${i + 1} Pomodoro${i ? "s" : ""}</option>`,
                  ).join("")}
                  </select>
                </div>

                <div class="pomodoro-goal-field">
                    <label for="focusDuration">Focus Duration (minutes)</label>
                   <input
                      type="number"
                      id="focusDuration"
                      min="1"
                      max="180"
                      step="1"
                      value="25"
                     required
                    >
                </div>

               

                <button type="submit">＋ Add Quest</button>
            </form>

            <div class="todo-list" id="todoList"></div>

            <p class="todo-empty" id="todoEmpty" hidden>
                No quests yet. Create your first daily quest!
            </p>
        </div>
    `;
    document.dispatchEvent(new Event("quests:load"));
  } else if (panelName === "friends") {
    topPanelContent.innerHTML = `
         <div class="friends-panel">

    <div class="market-category-tabs friends-category-tabs" role="tablist">
      <button type="button"
        class="market-category-tab active"
        data-friends-tab="friends"
        aria-selected="true">
        My Friends
      </button>

      <button type="button"
        class="market-category-tab"
        data-friends-tab="search"
        aria-selected="false">
        Search
      </button>

      <button type="button"
        class="market-category-tab"
        data-friends-tab="requests"
        aria-selected="false">
        My Requests
      </button>
    </div>

    <section class="market-category-panel friends-category-panel"
       id="friendsSearchPanel" hidden>

      <form class="friends-add-form" id="friendSearchForm">
        <input
          id="friendUsernameInput"
          type="search"
          placeholder="Search by username..."
          minlength="2"
          required>
        <button type="submit">Find people</button>
      </form>

      <p class="friends-panel-message"
        id="friendsMessage"
        role="status"></p>

      <section id="friendSearchSection" hidden>
        <h3>People</h3>
        <div id="friendSearchResults" class="friends-list"></div>
      </section>
    </section>

    <section class="market-category-panel friends-category-panel"
       id="friendsListPanel">

      <h3>Your Friends</h3>
      <div id="acceptedFriends" class="friends-list"></div>
    </section>

    <section class="market-category-panel friends-category-panel"
         id="friendsRequestsPanel"
         hidden>

         <section>
         <h3>Incoming Requests</h3>
         <div id="incomingFriends" class="friends-list"></div>
    </section>

  <div id="outgoingFriends" hidden></div>

</section>
  </div>
`;

    const message = document.getElementById("friendsMessage");
    const friendTabButtons =
      topPanelContent.querySelectorAll("[data-friends-tab]");

    const friendTabPanels = {
      friends: document.getElementById("friendsListPanel"),
      search: document.getElementById("friendsSearchPanel"),
      requests: document.getElementById("friendsRequestsPanel"),
    };

    const switchFriendsTab = (selectedTab) => {
      friendTabButtons.forEach((button) => {
        const active = button.dataset.friendsTab === selectedTab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      });

      Object.entries(friendTabPanels).forEach(([name, panel]) => {
        panel.hidden = name !== selectedTab;
      });
    };

    const friendsMainViews = [
      topPanelContent.querySelector(".friends-category-tabs"),
      ...Object.values(friendTabPanels),
    ];

    const profileView = document.createElement("section");
    profileView.className = "friends-profile-view";
    profileView.hidden = true;

    topPanelContent.querySelector(".friends-panel").appendChild(profileView);

    friendTabButtons.forEach((button) => {
      button.addEventListener("click", () => {
        switchFriendsTab(button.dataset.friendsTab);
      });
    });
    const avatarUrl = profileAvatarPath;
    const makeIdentity = (person) => {
      const identity = document.createElement("div");
      identity.className = "friends-identity";
      if (avatarUrl(person.avatar_id)) {
        const img = document.createElement("img");
        img.className = "friends-avatar";
        img.src = avatarUrl(person.avatar_id);
        img.alt = "";
        identity.append(img);
      }
      const copy = document.createElement("div");
      copy.className = "friends-identity-copy";

      const name = document.createElement("strong");
      name.textContent = "@" + (person.username || "player");

      const meta = document.createElement("small");
      meta.textContent = `${Number(person.points || 0).toLocaleString()} points · ${Number(person.completed_sessions || 0).toLocaleString()} focus sessions`;

      copy.append(name, meta);
      identity.append(copy);
      return identity;
    };

    const showProfilePreview = async (person) => {
      const profileId = person.id || person.user_id;

      const activeTab =
        [...friendTabButtons].find((button) =>
          button.classList.contains("active"),
        )?.dataset.friendsTab || "friends";

      profileView.dataset.returnTab = activeTab;

      friendsMainViews.forEach((view) => {
        view.hidden = true;
      });

      profileView.hidden = false;

      profileView.innerHTML = `
    <div class="friends-profile-topbar">
      <button type="button" class="friends-profile-back">
        ← Back to Friends
      </button>
    </div>

    <div class="friends-profile-card">

  <div class="friends-profile-emblems">
    <img class="friends-profile-left-emblem" alt="Left emblem">
    <div class="friends-profile-avatar"></div>
    <img class="friends-profile-right-emblem" alt="Right emblem">
  </div>

  <h2 class="friends-profile-username">Loading profile...</h2>

  <div class="friends-profile-stats"></div>

  <!-- FRIEND'S CITY -->
  <section class="friends-profile-city" hidden>

    <div class="friends-profile-city-heading">
      <h3>MY CITY</h3>
      <span class="friends-profile-city-stage"></span>
    </div>

    <img
      class="friends-profile-city-image"
      alt="Friend's city"
      loading="lazy">

    <div class="friends-profile-city-progress">
      <div class="friends-profile-city-track">
        <div class="friends-profile-city-bar"></div>
      </div>

      <small class="friends-profile-city-tasks"></small>
    </div>

  </section>

</div>
  `;

      profileView
        .querySelector(".friends-profile-back")
        .addEventListener("click", () => {
          profileView.hidden = true;

          // Restore the Friends category tabs.
          friendsMainViews[0].hidden = false;

          switchFriendsTab(profileView.dataset.returnTab);
        });

      const username = profileView.querySelector(".friends-profile-username");

      const statsBox = profileView.querySelector(".friends-profile-stats");

      if (!profileId) {
        username.textContent = "Profile unavailable";
        return;
      }

      try {
        const response = await fetch(
          `/api/user/public/${encodeURIComponent(profileId)}`,
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Could not load profile.");
        }

        username.textContent = "@" + data.username;

        // FRIEND CITY PROGRESS

        const citySection = profileView.querySelector(".friends-profile-city");

        if (data.city?.visible && data.city.image) {
          const cityImage = citySection.querySelector(
            ".friends-profile-city-image",
          );

          const stageLabel = citySection.querySelector(
            ".friends-profile-city-stage",
          );

          const progressBar = citySection.querySelector(
            ".friends-profile-city-bar",
          );

          const tasksLabel = citySection.querySelector(
            ".friends-profile-city-tasks",
          );

          const stage = Number(data.city.stage || 0);
          const stages = Number(data.city.stages || 11);
          const completed = Number(data.city.completed_tasks || 0);
          const percent = Math.max(
            0,
            Math.min(100, Number(data.city.progress_percent || 0)),
          );

          cityImage.src = data.city.image;
          cityImage.alt = `${data.city.name} city`;

          stageLabel.textContent =
            stage >= stages
              ? "Fully Restored"
              : `${stage} / ${stages} Restored`;

          progressBar.style.width = `${percent}%`;

          tasksLabel.textContent = `${completed} of ${stages} restoration tasks completed`;

          citySection.hidden = false;
        } else {
          citySection.hidden = true;
        }

        const avatar = profileView.querySelector(".friends-profile-avatar");

        const imagePath = profileAvatarPath(data.avatar_id);

        if (imagePath) {
          const img = document.createElement("img");
          img.src = imagePath;
          img.alt = "Profile avatar";
          avatar.append(img);
        }

        const leftFile = data.left_emblem || "";
        const rightFile = data.right_emblem || "";

        const leftImage = profileView.querySelector(
          ".friends-profile-left-emblem",
        );

        const rightImage = profileView.querySelector(
          ".friends-profile-right-emblem",
        );

        leftImage.hidden = !leftFile;
        rightImage.hidden = !rightFile;

        if (leftFile) {
          leftImage.src = `/static/emblems/${encodeURIComponent(leftFile)}`;
        } else {
          leftImage.removeAttribute("src");
        }

        if (rightFile) {
          rightImage.src = `/static/emblems/${encodeURIComponent(rightFile)}`;
        } else {
          rightImage.removeAttribute("src");
        }

        const totalMinutes = Math.floor(
          Number(data.total_study_seconds || 0) / 60,
        );

        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        const studyTime = hours ? `${hours}h ${minutes}m` : `${minutes}m`;

        const profileStats = [
          ["Total Points", Number(data.points || 0).toLocaleString()],
          [
            "Focus Sessions",
            Number(data.completed_sessions || 0).toLocaleString(),
          ],
          ["Total Study Time", studyTime],
          ["Current Streak", `${Number(data.current_streak || 0)} days`],
          ["Active Study Days", `${Number(data.active_days || 0)} days`],
          [
            "Completed Tasks",
            Number(data.completed_tasks || 0).toLocaleString(),
          ],
          ["Longest Streak", `${Number(data.longest_streak || 0)} days`],
        ];

        profileStats.forEach(([label, value]) => {
          const card = document.createElement("article");
          card.className = "friends-profile-stat";

          const number = document.createElement("strong");
          number.textContent = value;

          const caption = document.createElement("small");
          caption.textContent = label;

          card.append(number, caption);
          statsBox.append(card);
        });
      } catch (error) {
        username.textContent = error.message;
      }
    };

    const renderRows = (target, rows, mode) => {
      target.replaceChildren();
      if (!rows.length) {
        const empty = document.createElement("p");
        empty.className = "friends-empty";
        empty.textContent = "Nothing here yet.";
        target.append(empty);
        return;
      }
      rows.forEach((person) => {
        const row = document.createElement("div");
        row.className = "friends-row";
        row.append(makeIdentity(person));
        if (mode === "incoming") {
          [
            ["Accept", "accept"],
            ["Decline", "reject"],
          ].forEach(([label, action]) => {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = label;
            b.addEventListener("click", async () => {
              const r = await fetch(
                `/api/friends/requests/${person.request_id}`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action }),
                },
              );
              const d = await r.json();
              message.textContent = d.message || "Updated.";
              if (d.success) loadFriends();
            });
            row.append(b);
          });
        } else if (mode === "friend") {
          const actions = document.createElement("div");
          actions.className = "friends-result-actions";

          const viewButton = document.createElement("button");
          viewButton.type = "button";
          viewButton.className =
            "friends-action-button friends-secondary-button";
          viewButton.textContent = "View Profile";
          viewButton.addEventListener("click", () => {
            showProfilePreview(person);
          });

          const b = document.createElement("button");
          b.type = "button";
          b.className = "friends-action-button";
          b.textContent = "Remove";
          b.addEventListener("click", async () => {
            const r = await fetch(`/api/friends/${person.friendship_id}`, {
              method: "DELETE",
            });
            const d = await r.json();

            if (d.success) loadFriends();
            else message.textContent = d.message || "Could not remove friend.";
          });

          actions.append(viewButton, b);
          row.append(actions);
        }
        target.append(row);
      });
    };
    const loadFriends = async () => {
      try {
        const response = await fetch("/api/friends");
        const data = await response.json();
        if (response.status === 401 && data.auth_required) {
          document.dispatchEvent(new CustomEvent("auth:required"));
          message.textContent = "Sign in to connect with friends.";
          return;
        }
        if (!response.ok || !data.success)
          throw new Error(data.message || "Could not load friends.");
        renderRows(
          document.getElementById("incomingFriends"),
          data.incoming,
          "incoming",
        );
        renderRows(
          document.getElementById("acceptedFriends"),
          data.friends,
          "friend",
        );
        renderRows(
          document.getElementById("outgoingFriends"),
          data.outgoing,
          "outgoing",
        );
      } catch (error) {
        message.textContent = error.message;
      }
    };
    document
      .getElementById("friendSearchForm")
      .addEventListener("submit", async (event) => {
        event.preventDefault();

        const query = document
          .getElementById("friendUsernameInput")
          .value.trim();

        const section = document.getElementById("friendSearchSection");

        if (!section) {
          message.textContent = "Search section could not be loaded.";
          return;
        }

        let target = document.getElementById("friendSearchResults");

        if (!target) {
          target = document.createElement("div");
          target.id = "friendSearchResults";
          target.className = "friends-list";
          section.appendChild(target);
        }

        message.textContent = "";
        target.replaceChildren();

        try {
          const response = await fetch(
            `/api/friends/search?q=${encodeURIComponent(query)}`,
          );

          const data = await response.json();

          if (response.status === 401 && data.auth_required) {
            document.dispatchEvent(new CustomEvent("auth:required"));
            return;
          }

          if (!response.ok || !data.success) {
            throw new Error(data.message || "Search failed.");
          }

          section.hidden = false;

          if (!data.results?.length) {
            const empty = document.createElement("p");
            empty.className = "friends-empty";
            empty.textContent = "No matching users found.";
            target.append(empty);
            return;
          }

          data.results.forEach((person) => {
            const row = document.createElement("div");
            row.className = "friends-row friends-search-row";

            row.append(makeIdentity(person));

            const actions = document.createElement("div");
            actions.className = "friends-result-actions";

            const sendButton = document.createElement("button");
            sendButton.type = "button";
            sendButton.className = "friends-action-button";

            if (person.relationship === "friend") {
              sendButton.textContent = "Friends";
              sendButton.disabled = true;
            } else if (person.relationship === "sent") {
              sendButton.textContent = "Request Sent";
              sendButton.disabled = true;
            } else if (person.relationship === "incoming") {
              sendButton.textContent = "View Request";
              sendButton.addEventListener("click", () => {
                switchFriendsTab("requests");
              });
            } else {
              sendButton.textContent = "Send Request";

              sendButton.addEventListener("click", async () => {
                sendButton.disabled = true;

                try {
                  const requestResponse = await fetch("/api/friends/request", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      username: person.username,
                    }),
                  });

                  const result = await requestResponse.json();

                  if (!requestResponse.ok || !result.success) {
                    throw new Error(
                      result.message || "Could not send request.",
                    );
                  }

                  sendButton.textContent = "Request Sent";
                  message.textContent = "Friend request sent!";

                  await loadFriends();
                } catch (error) {
                  message.textContent = error.message;
                  sendButton.disabled = false;
                }
              });
            }

            const viewButton = document.createElement("button");
            viewButton.type = "button";
            viewButton.className =
              "friends-action-button friends-secondary-button";
            viewButton.textContent = "View Profile";

            viewButton.addEventListener("click", () => {
              showProfilePreview(person);
            });

            actions.append(sendButton, viewButton);
            row.append(actions);
            target.append(row);
          });
        } catch (error) {
          message.textContent = error.message;
        }
      });

    loadFriends();
  } else if (panelName === "profile") {
    const avatarChoices = Array.from({ length: 38 }, (_, index) => {
      const id = `avatar-${String(index + 1).padStart(3, "0")}`;
      return [id, profileAvatarPath(id)];
    });

    topPanelContent.innerHTML = `

       <section class="profile-page profile-dashboard" id="accountPanel" aria-live="polite">

       <header class="profile-dashboard-header">
       <div class="profile-dashboard-title">
          <span class="profile-feather">❧</span>
      <div>
        <h2>Profile</h2>
        <p>Your personal productivity space.</p>
      </div>
    </div>
    <button type="button" class="profile-dashboard-close" aria-label="Close profile">×</button>
  </header>

  <section class="profile-identity-card">
    <div class="profile-dashboard-emblems">
      <img id="accountLeftEmblem" src="/static/emblems/01_Royal_Crown.png" alt="">
      <div class="profile-avatar-empty" id="accountAvatar"></div>
      <img id="accountRightEmblem" src="/static/emblems/03_Tree_of_Life.png" alt="">
    </div>

    <div class="profile-identity-copy">
      <h3 id="accountName">Loading profile…</h3>
      <p id="accountStatus">Focus · Study · Build · Grow</p>
    </div>

    <button type="button" class="profile-edit-open" id="openProfileEditor">
      ✎ Edit Profile
    </button>
  </section>

  <section class="profile-dashboard-progress">
    <h3>▥ Study Progress</h3>

    <div class="profile-dashboard-grid" id="accountStats" hidden>
      <article class="profile-dashboard-stat">
        <span>◷</span>
        <strong id="accountTotalStudyTime">—</strong>
        <small>Total Study Time</small>
      </article>

      <article class="profile-dashboard-stat">
        <span>✧</span>
        <strong id="accountSessions">0</strong>
        <small>Completed Pomodoros</small>
      </article>

      <article class="profile-dashboard-stat">
        <span>♨</span>
        <strong id="accountCurrentStreak">0 days</strong>
        <small>Current Study Streak</small>
      </article>

      <article class="profile-dashboard-stat">
        <span>▦</span>
        <strong id="accountActiveDays">0 days</strong>
        <small>Active Study Days</small>
      </article>

      <article class="profile-dashboard-stat">
        <span>🏆</span>
        <strong id="accountCompletedTasks">0</strong>
        <small>Tasks Completed</small>
      </article>

      <article class="profile-dashboard-stat">
        <span>⌁</span>
        <strong id="accountDailyAverage">—</strong>
        <small>Daily Average</small>
      </article>
    </div>

    <section class="profile-weekly-goal">
      <div>
        <strong>◎ Weekly Study Goal</strong>
        <span id="accountWeeklyGoalText">— / — hours</span>
      </div>
      <div class="profile-goal-track">
        <div id="accountWeeklyGoalBar"></div>
      </div>
      <small id="accountWeeklyGoalPercent">—</small>
    </section>

    <div class="profile-extra-stats">
      <article>
        <span>Longest Study Streak</span>
        <strong id="accountLongestStreak">—</strong>
      </article>
      <article>
        <span>Total Focus Time (This Month)</span>
        <strong id="accountMonthlyFocus">—</strong>
      </article>
    </div>
  </section>

  <div class="profile-account-footer" id="profileAccountFooter">
    <a class="account-logout-button" href="/auth/logout">Sign out</a>
  </div>

</section>

<div class="profile-modal-backdrop" id="profileModal" hidden>
    <section class="profile-edit-modal" role="dialog" aria-modal="true" aria-labelledby="profileModalTitle">

        <button type="button" class="profile-modal-close" id="closeProfileEditor">×</button>

        <form id="profileEditForm" class="profile-edit-form">

         <!-- LEFT COLUMN -->

<div class="profile-modal-column profile-left-column">

    <section class="profile-left-card profile-study-card">

        <!-- PROFILE + EMBLEMS -->
        <div class="profile-avatar-with-emblems">

            <div class="profile-emblem-slot">
                <button
                    type="button"
                    class="profile-side-emblem"
                    id="leftProfileEmblem"
                    aria-label="Left emblem">
                </button>
            </div>

            <div
                class="profile-main-avatar"
                id="profileModalAvatarPreview">
                <span>Profile</span>
            </div>

            <div class="profile-emblem-slot">
                <button
                    type="button"
                    class="profile-side-emblem"
                    id="rightProfileEmblem"
                    aria-label="Right emblem">
                </button>
            </div>

        </div>

        <!-- USERNAME INSIDE THE SAME FRAME -->
        <section class="profile-username-field">
            <label for="profileUsername">Username</label>

            <div class="profile-username-display">
                <span>@</span>
                <input
                    id="profileUsername"
                    name="username"
                    minlength="3"
                    maxlength="16"
                    pattern="[A-Za-z0-9_]+"
                    autocomplete="username"
                    required>
            </div>
        </section>

        <!-- CITY BUTTON ON THE FRAME EDGE -->
        <button
          type="button"
          id="profileOpenCityBtn"
          class="profile-open-city-button">

         <span class="profile-open-city-label">MY CITY</span>

         <img
           id="profileCityPreviewImage"
           src=""
           alt="My City">
        </button>

    </section>

    <!-- SAVE BUTTON -->
    <div class="profile-modal-footer">

        <p
            class="profile-save-message"
            id="profileSaveMessage"
            role="status">
        </p>

        <button class="profile-save-button" type="submit">
            Save changes
        </button>

    </div>

</div>

            <!-- RIGHT COLUMN -->
            <div class="profile-modal-column profile-right-column">
                

                <div class="profile-modal-panel profile-selection-panel">

                    <section class="profile-avatar-section">
                        <h4>Choose your avatar</h4>

                        <div class="profile-avatar-toolbar">
  <div class="profile-avatar-filters">
    <button type="button" class="active" data-gender="all">All</button>
    <button type="button" data-gender="female">Female</button>
    <button type="button" data-gender="male">Male</button>
  </div>

  <div class="profile-avatar-pagination" id="profileAvatarPagination">
    <button type="button" id="avatarPrevPage">‹</button>
    <span id="avatarPageInfo">1 / 5</span>
    <button type="button" id="avatarNextPage">›</button>
  </div>
</div>

<div class="profile-avatar-choices" id="profileAvatarChoices"></div>
                    </section>

                    <div class="profile-section-divider"></div>

                    <section class="profile-emblem-section">
                        <h4>Choose an emblem</h4>
                        <div class="profile-emblem-toolbar">
  <div class="profile-emblem-side-tabs">
    <button type="button" class="active" data-emblem-side="left">
      Left Emblem
    </button>
    <button type="button" data-emblem-side="right">
      Right Emblem
    </button>
  </div>

  <button
  type="button"
  id="removeSelectedEmblem"
  class="profile-emblem-remove">
  Remove Emblem
  </button>

  <div class="profile-emblem-pagination">
    <button type="button" id="emblemPrevPage">‹</button>
    <span id="emblemPageInfo">1 / 2</span>
    <button type="button" id="emblemNextPage">›</button>
  </div>
</div>

<div class="profile-emblem-choices" id="profileEmblemChoices"></div>

                    </section>

                </div>
            </div>

            
        </form>
    </section>
</div>


    `;

    // Keep the editor outside the sliding top panel: fixed positioning must be relative to the viewport.
    const profileModalElement = document.getElementById("profileModal");
    document.body.appendChild(profileModalElement);

    const form = document.getElementById("profileEditForm");
    const nameElement = document.getElementById("accountName");
    const saveMessage = document.getElementById("profileSaveMessage");
    const usernameInput = document.getElementById("profileUsername");
    const avatarBox = document.getElementById("accountAvatar");
    const choicesBox = document.getElementById("profileAvatarChoices");
    const modalAvatarPreview = document.getElementById(
      "profileModalAvatarPreview",
    );

    const modal = document.getElementById("profileModal");

    const profileCityPreviewImage = document.getElementById(
      "profileCityPreviewImage",
    );

    const syncProfileCityPreview = () => {
      const currentCityImage = document.querySelector(".city-preview-cover");

      if (currentCityImage && profileCityPreviewImage) {
        profileCityPreviewImage.src =
          currentCityImage.currentSrc || currentCityImage.src;
      }
    };

    syncProfileCityPreview();

    const accountStats = document.getElementById("accountStats");

    const formatStudyTime = (seconds) => {
      const totalMinutes = Math.floor(Number(seconds || 0) / 60);
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;

      return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
    };

    let selectedAvatar = "avatar-001";
    let hasSavedAvatar = false;

    const normalizeAvatarId = (id) => {
      const match = /^avatar-(\d+)$/.exec(id || "");
      return match
        ? `avatar-${String(Number(match[1])).padStart(3, "0")}`
        : "avatar-001";
    };

    const avatarPath = profileAvatarPath;

    const showAvatar = () => {
      avatarBox.replaceChildren();

      if (hasSavedAvatar) {
        const image = document.createElement("img");
        image.src = avatarPath(selectedAvatar);
        image.alt = "Selected profile avatar";
        avatarBox.append(image);
      }

      avatarBox.classList.toggle("has-avatar", hasSavedAvatar);

      const previewImage = document.createElement("img");
      previewImage.src = avatarPath(selectedAvatar);
      previewImage.alt = "Selected avatar preview";

      modalAvatarPreview.replaceChildren(previewImage);
    };

    const openModal = () => {
      modal.hidden = false;
      document.body.classList.add("profile-modal-open");
      usernameInput.focus();
    };

    const closeModal = () => {
      modal.hidden = true;
      document.body.classList.remove("profile-modal-open");
    };

    document
      .getElementById("profileOpenCityBtn")
      .addEventListener("click", () => {
        syncProfileCityPreview();

        const cityButton = document.getElementById("openCityBtn");

        if (!cityButton) {
          saveMessage.textContent = "City view is unavailable.";
          return;
        }

        closeModal();
        cityButton.click();
      });
    
    document
      .getElementById("openProfileEditor")
      .addEventListener("click", openModal);

    document
      .getElementById("closeProfileEditor")
      .addEventListener("click", closeModal);

    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeModal();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) closeModal();
    });

    // EMBLEM GALLERY
    const emblemFiles = [
      "01_Royal_Crown.png",
      "03_Tree_of_Life.png",
      "04_Phoenix.png",
      "05_Pathfinder_Compass.png",
      "06_Timekeeper_Hourglass.png",
      "07_Arcane_Crystal.png",
      "08_Laureate_Wreath.png",
      "09_Obsidian_Moon.png",
    ];
    let earnedEmblemFiles = new Set();

    try {
      const achievementResponse = await fetch("/api/achievements", {
        headers: { Accept: "application/json" },
      });

      const achievementData = await achievementResponse.json();

      if (!achievementResponse.ok || !achievementData.success) {
        throw new Error("Could not load achievements.");
      }

      earnedEmblemFiles = new Set(
        achievementData.achievements
          .filter((achievement) => achievement.earned)
          .map((achievement) => achievement.image),
      );
    } catch (error) {
      console.warn("Achievement data unavailable:", error);
    }

    const emblemBox = document.getElementById("profileEmblemChoices");
    const leftEmblem = document.getElementById("leftProfileEmblem");
    const rightEmblem = document.getElementById("rightProfileEmblem");

    let activeEmblemSide = "left";
    let selectedLeftEmblem = "";
    let selectedRightEmblem = "";

    const emblemPath = (file) => `/static/emblems/${file}`;

    const removeSelectedEmblemButton = document.getElementById(
      "removeSelectedEmblem",
    );

    const renderSideEmblems = () => {
      leftEmblem.innerHTML = selectedLeftEmblem
        ? `<img src="${emblemPath(selectedLeftEmblem)}" alt="Left emblem">`
        : "";

      rightEmblem.innerHTML = selectedRightEmblem
        ? `<img src="${emblemPath(selectedRightEmblem)}" alt="Right emblem">`
        : "";

      const accountLeftEmblem = document.getElementById("accountLeftEmblem");
      const accountRightEmblem = document.getElementById("accountRightEmblem");

      accountLeftEmblem.hidden = !selectedLeftEmblem;
      accountRightEmblem.hidden = !selectedRightEmblem;

      if (selectedLeftEmblem) {
        accountLeftEmblem.src = emblemPath(selectedLeftEmblem);
      }

      if (selectedRightEmblem) {
        accountRightEmblem.src = emblemPath(selectedRightEmblem);
      }

      leftEmblem.classList.toggle("active", activeEmblemSide === "left");
      rightEmblem.classList.toggle("active", activeEmblemSide === "right");

      const currentEmblem =
        activeEmblemSide === "left" ? selectedLeftEmblem : selectedRightEmblem;

      removeSelectedEmblemButton.disabled = !currentEmblem;
    };

    const emblemPrevPage = document.getElementById("emblemPrevPage");
    const emblemNextPage = document.getElementById("emblemNextPage");
    const emblemPageInfo = document.getElementById("emblemPageInfo");

    let emblemPage = 0;
    const emblemsPerPage = 4;

    const renderEmblemGallery = () => {
      const unavailableEmblem =
        activeEmblemSide === "left" ? selectedRightEmblem : selectedLeftEmblem;

      const currentSelectedEmblem =
        activeEmblemSide === "left" ? selectedLeftEmblem : selectedRightEmblem;

      const allEmblems = emblemFiles.map((file) => ({
        file,
        locked: !earnedEmblemFiles.has(file),
      }));

      const totalPages = Math.ceil(emblemFiles.length / emblemsPerPage);
      const start = emblemPage * emblemsPerPage;

      const visibleEmblems = allEmblems.slice(start, start + emblemsPerPage);

      emblemBox.innerHTML = visibleEmblems
        .map((item, index) => {
          // Diğer tarafta seçilmiş arma seçeneklerde görünmesin.
          // Boş yuva bırakarak sayfa düzenini koruyoruz.
          if (!item.locked && item.file === unavailableEmblem) {
            return `
          <div
            class="profile-emblem-choice unavailable"
            aria-label="Already selected on the other side">

           <img src="${emblemPath(item.file)}" alt="">

           <span class="already-selected-label">
           ALREADY SELECTED
           </span>
          </div>
          `;
          }

          if (item.locked) {
            return `
          <button
            type="button"
            class="profile-emblem-choice locked"
            disabled
            aria-label="Locked emblem"
            title="Unlock through achievements">
            <span class="profile-emblem-lock">🔒</span>
          </button>
        `;
          }

          const file = item.file;
          const selected = currentSelectedEmblem === file;

          return `
        <button
          type="button"
          class="profile-emblem-choice ${selected ? "selected" : ""}"
          data-emblem-file="${file}"
          aria-pressed="${selected}"
          aria-label="Choose emblem ${start + index + 1}">
          <img src="${emblemPath(file)}" alt="Emblem">
        </button>
      `;
        })
        .join("");

      emblemPageInfo.textContent = `${emblemPage + 1} / ${totalPages}`;

      emblemPrevPage.disabled = emblemPage === 0;
      emblemNextPage.disabled = emblemPage >= totalPages - 1;

      emblemBox.querySelectorAll("[data-emblem-file]").forEach((button) => {
        button.addEventListener("click", () => {
          const file = button.dataset.emblemFile;

          if (activeEmblemSide === "left") {
            selectedLeftEmblem = file;
          } else {
            selectedRightEmblem = file;
          }

          renderSideEmblems();
          renderEmblemGallery();
        });
      });
    };

    removeSelectedEmblemButton.addEventListener("click", () => {
      if (activeEmblemSide === "left") {
        selectedLeftEmblem = "";
      } else {
        selectedRightEmblem = "";
      }

      renderSideEmblems();
      renderEmblemGallery();
    });

    emblemPrevPage.addEventListener("click", () => {
      if (emblemPage > 0) {
        emblemPage--;
        renderEmblemGallery();
      }
    });

    emblemNextPage.addEventListener("click", () => {
      const totalPages = Math.ceil(emblemFiles.length / emblemsPerPage);

      if (emblemPage < totalPages - 1) {
        emblemPage++;
        renderEmblemGallery();
      }
    });

    document.querySelectorAll("[data-emblem-side]").forEach((button) => {
      button.addEventListener("click", () => {
        activeEmblemSide = button.dataset.emblemSide;

        document.querySelectorAll("[data-emblem-side]").forEach((tab) => {
          tab.classList.toggle("active", tab === button);
        });

        renderSideEmblems();
        renderEmblemGallery();
      });
    });

    renderSideEmblems();
    renderEmblemGallery();

    const paginationBox = document.getElementById("profileAvatarPagination");
    const pageInfo = document.getElementById("avatarPageInfo");
    const prevPage = document.getElementById("avatarPrevPage");
    const nextPage = document.getElementById("avatarNextPage");

    let avatarPage = 0;
    const avatarsPerPage = 8;
    let activeGender = "all";

    const genderFilters = document.querySelectorAll(
      ".profile-avatar-filters [data-gender]",
    );

    const getFilteredAvatars = () => {
      if (activeGender === "all") return avatarChoices;

      return avatarChoices.filter(([id]) => {
        const match = /^avatar-(\d+)$/.exec(id);
        if (!match) return false;

        const index = Number(match[1]) - 1;
        const fileName = PROFILE_AVATAR_FILES[index];
        const isMale = MALE_AVATAR_FILES.has(fileName);

        return activeGender === "male" ? isMale : !isMale;
      });
    };

    const renderAvatarChoices = () => {
      const filteredAvatars = getFilteredAvatars();
      const totalAvatarPages = Math.max(
        1,
        Math.ceil(filteredAvatars.length / avatarsPerPage),
      );

      avatarPage = Math.min(avatarPage, totalAvatarPages - 1);

      const start = avatarPage * avatarsPerPage;
      const visibleAvatars = filteredAvatars.slice(
        start,
        start + avatarsPerPage,
      );

      choicesBox.innerHTML = visibleAvatars
        .map(
          ([id, src], index) => `
        <button
          type="button"
          class="profile-avatar-choice ${id === selectedAvatar ? "selected" : ""}"
          data-avatar-id="${id}"
          aria-label="Choose avatar ${start + index + 1}"
          aria-pressed="${id === selectedAvatar}"
        >
          <img src="${src}" alt="Avatar ${start + index + 1}">
        </button>
      `,
        )
        .join("");

      choicesBox.querySelectorAll("[data-avatar-id]").forEach((button) => {
        button.addEventListener("click", () => {
          selectedAvatar = button.dataset.avatarId;
          renderAvatarChoices();
          showAvatar();
        });
      });

      pageInfo.textContent = `${avatarPage + 1} / ${totalAvatarPages}`;
      prevPage.disabled = avatarPage === 0;
      nextPage.disabled = avatarPage >= totalAvatarPages - 1;
    };

    genderFilters.forEach((button) => {
      button.addEventListener("click", () => {
        activeGender = button.dataset.gender;
        avatarPage = 0;

        genderFilters.forEach((filter) => {
          filter.classList.toggle("active", filter === button);
        });

        renderAvatarChoices();
      });
    });

    prevPage.addEventListener("click", () => {
      if (avatarPage > 0) {
        avatarPage--;
        renderAvatarChoices();
      }
    });

    nextPage.addEventListener("click", () => {
      const totalAvatarPages = Math.max(
        1,
        Math.ceil(getFilteredAvatars().length / avatarsPerPage),
      );

      if (avatarPage < totalAvatarPages - 1) {
        avatarPage++;
        renderAvatarChoices();
      }
    });

    renderAvatarChoices();

    fetch("/api/user/session", { headers: { Accept: "application/json" } })
      .then((response) => response.json().then((data) => ({ response, data })))
      .then(({ response, data }) => {
        if (!response.ok || !data.authenticated) {
          nameElement.textContent = "Guest mode";
          document.getElementById("openProfileEditor").hidden = true;
          accountStats.hidden = true;

          document.getElementById("accountStatus").textContent =
            "Sign in with Google to create your profile.";

          const login = document.createElement("a");
          login.className = "account-login-button";
          login.href = "/auth/google";
          login.textContent = "Continue with Google";

          document
            .getElementById("profileAccountFooter")
            .replaceChildren(login);

          return;
        }

        usernameInput.value = (data.username || "").startsWith("google_")
          ? ""
          : data.username || "";

        selectedAvatar = normalizeAvatarId(data.avatar_id || "avatar-001");
        selectedLeftEmblem = data.left_emblem || "";
        selectedRightEmblem = data.right_emblem || "";

        renderSideEmblems();
        renderEmblemGallery();

        hasSavedAvatar = Boolean(
          data.avatar_id && data.avatar_id !== "avatar-01",
        );

        showAvatar();

        nameElement.textContent = (data.username || "").startsWith("google_")
          ? "Choose your username"
          : "@" + (data.username || "new_user");

        document.getElementById("accountSessions").textContent = Number(
          data.completed_sessions || 0,
        ).toLocaleString();
        // STUDY STATISTICS
        const totalStudySeconds = Number(data.total_study_seconds || 0);
        const activeDays = Number(data.active_days || 0);

        document.getElementById("accountTotalStudyTime").textContent =
          formatStudyTime(totalStudySeconds);

        document.getElementById("accountCurrentStreak").textContent =
          `${Number(data.current_streak || 0)} days`;

        document.getElementById("accountActiveDays").textContent =
          `${activeDays} days`;

        document.getElementById("accountCompletedTasks").textContent = Number(
          data.completed_tasks || 0,
        ).toLocaleString();

        document.getElementById("accountDailyAverage").textContent =
          formatStudyTime(activeDays ? totalStudySeconds / activeDays : 0);

        document.getElementById("accountLongestStreak").textContent =
          `${Number(data.longest_streak || 0)} days`;

        accountStats.hidden = false;

        renderAvatarChoices();
      });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      saveMessage.textContent = "Saving…";
      saveMessage.classList.remove("is-error");
      const submit = form.querySelector("button[type=submit]");
      submit.disabled = true;
      try {
        const response = await fetch("/api/user/profile", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            username: usernameInput.value.trim(),
            avatar_id: selectedAvatar,
            left_emblem: selectedLeftEmblem,
            right_emblem: selectedRightEmblem,
          }),
        });
        const result = await response.json();
        saveMessage.textContent =
          result.message ||
          (result.success ? "Saved." : "Could not save profile.");
        saveMessage.classList.toggle("is-error", !response.ok);
        if (response.ok && result.success) {
          nameElement.textContent = "@" + result.username;
          hasSavedAvatar = true;
          showAvatar();
          closeModal();
        }
      } catch {
        saveMessage.textContent = "Connection error. Please try again.";
        saveMessage.classList.add("is-error");
      } finally {
        submit.disabled = false;
      }
    });
  } else {
    topPanelContent.textContent = panel.content;
  }
});

window.showAchievementUnlocked = showAchievementUnlocked;
