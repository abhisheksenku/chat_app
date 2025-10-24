document.addEventListener("DOMContentLoaded", () => {
  const token = sessionStorage.getItem("token");
  if (!token) {
    // Redirect to login page if token doesn't exist
    window.location.href = "/login";
  }
  // ================== DOM ELEMENTS & VARIABLES ==================
  const container = document.querySelector(".container");
  const tabs = document.querySelectorAll(".menu-links li");
  const contentPanels = document.querySelectorAll(".content-panel");
  const midsectionHeader = document.getElementById("main-midsection-header");

  const profileSettingsPanel = document.getElementById(
    "profile-settings-content"
  );
  const generalSettingsPanel = document.getElementById(
    "general-settings-content"
  );
  const newContactPanel = document.getElementById("new-contact-content");
  const newGroupPanel = document.getElementById("new-group-content");

  const messageInput = document.getElementById("message-input");

  let lastActiveTabId = "chats-tab";

  // ================== HELPER FUNCTIONS ==================

  // Hide all main panels (chat, status, placeholder)
  function hideAllMainPanels() {
    document.querySelector(".main-placeholder")?.classList.remove("active");
    document.querySelector(".chat-view")?.classList.remove("active");
    document.querySelector(".status-view")?.classList.remove("active");
  }

  // Show a specific panel (settings, profile, new contact, etc.)
  function showPanel(panelToShow) {
    midsectionHeader.style.display = "none";
    contentPanels.forEach((p) => p.classList.remove("active"));
    tabs.forEach((t) => t.classList.remove("active"));
    panelToShow.classList.add("active");
  }

  // Restore main tabs view
  function showMainTabs() {
    contentPanels.forEach((p) => p.classList.remove("active"));
    midsectionHeader.style.display = "block";
    tabs.forEach((t) => t.classList.remove("active"));

    const activeTab = document.getElementById(lastActiveTabId);
    if (activeTab) activeTab.classList.add("active");

    const contentId = lastActiveTabId.replace("-tab", "-content");
    const contentPanel = document.getElementById(contentId);
    if (contentPanel) contentPanel.classList.add("active");
  }

  // ================== SIDEBAR TAB SWITCH ==================
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      // 1. First, handle the visual UI switch
      lastActiveTabId = tab.id;
      showMainTabs();

      if (window.innerWidth <= 768) {
        container.classList.remove("mobile-chat-active");
      }

      // 2. NEW: After showing the panel, decide which data to load
      if (tab.id === "contacts-tab") {
        // If the contacts tab was clicked, call the worker function from contacts.js
        if (
          window.contactsManager &&
          typeof window.contactsManager.load === "function"
        ) {
          window.contactsManager.load();
        }
      }
      // You can add 'else if' blocks here for other tabs later
      // else if (tab.id === 'chats-tab') { ... }
    });
  });

  // ================== DARK MODE TOGGLE ==================
  const toggleModeButton = document.querySelector(".toggle-mode button");
  const body = document.body;
  const modeIcon = document.getElementById("modeIcon");

  function toggleDarkMode() {
    body.classList.toggle("dark");
    const isDark = body.classList.contains("dark");

    modeIcon.className = isDark ? "bx bx-sun icon" : "bx bx-moon icon";

    const mobileDarkBtn = document.getElementById("mobile-darkmode-btn");
    mobileDarkBtn.querySelector("i").className = isDark
      ? "bx bx-sun"
      : "bx bx-moon";
    mobileDarkBtn.querySelector("span").textContent = isDark
      ? "Light Mode"
      : "Dark Mode";
  }

  toggleModeButton.addEventListener("click", toggleDarkMode);

  // ================== PROFILE & SETTINGS ==================
  const profileButton = document.getElementById("profile-button");
  const profileModal = document.getElementById("profile-modal");
  const closeProfileModal = document.getElementById("close-profile-modal");
  const editProfileButton = document.querySelector(".edit-btn");
  const backButtonProfile = document.getElementById("back-button-profile");
  const settingsButton = document.getElementById("settings-button");
  const backButtonSettings = document.getElementById("back-button-settings");

  profileButton.addEventListener("click", () => {
    if (!profileSettingsPanel.classList.contains("active")) {
      profileModal.classList.add("active");
    }
  });

  closeProfileModal.addEventListener("click", () =>
    profileModal.classList.remove("active")
  );

  profileModal.addEventListener("click", (e) => {
    if (e.target.id === "profile-modal")
      profileModal.classList.remove("active");
  });

  editProfileButton.addEventListener("click", () => {
    profileModal.classList.remove("active");
    showPanel(profileSettingsPanel);
  });

  settingsButton.addEventListener("click", () =>
    showPanel(generalSettingsPanel)
  );
  backButtonProfile.addEventListener("click", showMainTabs);
  backButtonSettings.addEventListener("click", showMainTabs);

  // ================== CHAT CLICK HANDLING ==================
  const chatList = document.querySelector(".chat-list-items");
  const chatView = document.querySelector(".chat-view");
  const placeholder = document.querySelector(".main-placeholder");
  const chatHeaderName = document.getElementById("chat-header-name");
  const chatHeaderImg = document.getElementById("chat-header-img");

  if (chatList) {
    chatList.addEventListener("click", (e) => {
      const chatItem = e.target.closest(".chat");
      if (!chatItem) return;

      hideAllMainPanels();
      chatView.classList.add("active");

      chatHeaderName.textContent =
        chatItem.dataset.name ||
        chatItem.querySelector(".chat-name")?.textContent ||
        "Chat";
      chatHeaderImg.src =
        chatItem.dataset.img || chatItem.querySelector("img")?.src || "";

      if (window.innerWidth <= 768)
        container.classList.add("mobile-chat-active");
    });
  }

  // ================== STATUS CLICK HANDLING ==================
  const statusList = document.querySelectorAll(".status-link");
  const statusView = document.getElementById("status-view");
  const statusUserName = document.getElementById("status-user-name");
  const statusUserImg = document.getElementById("status-user-img");
  const statusTime = document.getElementById("status-time");
  const statusImage = document.getElementById("status-image");
  const closeStatusView = document.getElementById("close-status-view");

  statusList.forEach((status) => {
    status.addEventListener("click", () => {
      hideAllMainPanels();
      statusView.classList.add("active");

      statusUserName.textContent = status.dataset.name || "Status";
      statusUserImg.src =
        status.dataset.img || status.querySelector("img")?.src || "";
      statusImage.src =
        status.dataset.img || status.querySelector("img")?.src || "";
      statusTime.textContent = new Date().toLocaleTimeString();

      if (window.innerWidth <= 768)
        container.classList.add("mobile-chat-active");
    });
  });

  closeStatusView.addEventListener("click", () => {
    statusView.classList.remove("active");
    showMainTabs();
    container.classList.remove("mobile-chat-active");
  });

  // ================== MOBILE MENU ==================
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const mobileMenu = document.getElementById("mobile-menu");
  const mobileProfileBtn = document.getElementById("mobile-profile-btn");
  const mobileDarkmodeBtn = document.getElementById("mobile-darkmode-btn");
  const mobileSettingsBtn = document.getElementById("mobile-settings-btn");

  mobileMenuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    mobileMenu.classList.toggle("active");
  });

  mobileProfileBtn.addEventListener("click", () => {
    mobileMenu.classList.remove("active");
    profileButton.click();
  });
  mobileDarkmodeBtn.addEventListener("click", () => {
    mobileMenu.classList.remove("active");
    toggleDarkMode();
  });
  mobileSettingsBtn.addEventListener("click", () => {
    mobileMenu.classList.remove("active");
    settingsButton.click();
  });

  // ================== NEW CONTACT & GROUP ==================
  const newChatBtn = document.getElementById("new-chat-btn");
  const newChatMenu = document.getElementById("new-chat-menu");
  const newContactBtn = document.getElementById("menu-new-contact");
 

  newChatBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    newChatMenu.classList.toggle("active");
  });

  newContactBtn.addEventListener("click", () => {
    newChatMenu.classList.remove("active");
    showPanel(newContactPanel);
  });



  // ================== MOBILE CHAT BACK BUTTON ==================
  const mobileBackBtn = document.querySelector(".mobile-back-btn");
  mobileBackBtn.addEventListener("click", () =>
    container.classList.remove("mobile-chat-active")
  );

  // ================== EXPOSE HELPERS ==================
  window.showPanel = showPanel;
  window.showMainTabs = showMainTabs;
});
