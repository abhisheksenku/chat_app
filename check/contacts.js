/* ==========================
   CONTACTS HUB V2 - COMPLETE
========================== */

document.addEventListener("DOMContentLoaded", () => {
  const contactCategories = document.querySelectorAll(".contact-category");
  const contactsContent = document.getElementById("contacts-content");
  const userCache = {};
  // --- ACCORDION TOGGLE ---
  contactCategories.forEach((categoryEl) => {
    categoryEl.addEventListener("click", (e) => {
      // Prevent clicks on buttons from toggling accordion
      if (e.target.closest(".action-btn") || e.target.closest(".unblock-btn"))
        return;

      // Toggle current category
      const isActive = categoryEl.classList.contains("active");
      contactCategories.forEach((el) => el.classList.remove("active"));
      if (!isActive) categoryEl.classList.add("active");
    });
  });

  // --- CREATE LIST ITEM ---
  const createContactListItem = (user, category) => {
    const li = document.createElement("li");
    li.className = "contact-list-item";
    li.dataset.userId = user.id;

    let actionButtons = "";

    switch (category) {
      case "receivedRequests":
        actionButtons = `
          <button class="action-btn accept-btn" data-request-id="${
            user.Contact?.id
          }" title="Accept">

            <i class="fas fa-check"></i>
          </button>
          <button class="action-btn decline-btn" data-request-id="${
            user.Contact?.id 
          }" title="Decline">
            <i class="fas fa-times"></i>
          </button>`;
        break;
      case "availableUsers":
        actionButtons = `
          <button class="action-btn add-btn" title="Add Friend">
            <i class="fas fa-user-plus"></i>
          </button>`;
        break;
      case "friends":
        actionButtons = `
          <button class="action-btn remove-btn" title="Unfriend">
            <i class="fas fa-user-minus"></i>
          </button>`;
        break;
      case "sentRequests":
        actionButtons = `
          <button class="action-btn cancel-request-btn" title="Cancel Request">
            <i class="fas fa-undo"></i>
          </button>`;
        break;
      case "blockedUsers":
        actionButtons = `
          <button class="unblock-btn" title="Unblock">Unblock</button>`;
        break;
    }

    li.innerHTML = `
      <img src="${
        user.img ||
        `https://placehold.co/45x45/695cfe/ffffff?text=${user.name[0].toUpperCase()}`
      }" 
           alt="${user.name}'s profile picture" class="chat-img" />
      <div class="contact-item-info">
        <h4>${user.name}</h4>
      </div>
      <div class="contact-item-actions">${actionButtons}</div>
    `;

    return li;
  };
  const toast = document.getElementById("toast-notification"); // make sure this exists in your HTML
  let toastTimer;
  function showToast(message) {
    if (!toast) return; // safety check
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("show");
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3000); // toast disappears after 3 seconds
  }
  // --- RENDER CATEGORY ---
  const renderCategory = (listId, users, category) => {
    const listEl = document.getElementById(listId);
    if (!listEl) return;
    listEl.innerHTML = "";

    if (users.length === 0) {
      listEl.innerHTML =
        '<li><p class="empty-list-message">Nothing to show here.</p></li>';
    } else {
      users.forEach((user) => {
        listEl.appendChild(createContactListItem(user, category));
      });
    }

    // Update badge
    const categoryEl = listEl.closest(".contact-category");
    if (!categoryEl) return;
    let badge = categoryEl.querySelector(".contact-badge");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "contact-badge";
      const header = categoryEl.querySelector("h4");
      if (header) header.appendChild(badge);
    }
    badge.textContent = users.length;
    badge.style.display = users.length > 0 ? "inline-flex" : "none";
  };

  // --- HANDLE BUTTON CLICKS (Delegation) ---
  contactsContent.addEventListener("click", async (e) => {
    const button = e.target.closest(".action-btn, .unblock-btn");
    if (!button) return;

    e.stopPropagation(); // Prevent accordion toggle
    const li = button.closest(".contact-list-item");
    const categoryEl = li.closest(".contact-category");
    const category = categoryEl.dataset.category;
    const userId = li.dataset.userId;

    // Fetch user info from cached API data or server (placeholder example)
    const user = await getUserById(category, userId);
    if (!user) return;
    const token = sessionStorage.getItem("token");
    if (!token) return;
    const requestId = button.dataset.requestId;
    try {
      switch (true) {
        case button.classList.contains("accept-btn"):
          await axios.post(
            `/api/contacts/accept/${requestId}`,
            { action: "accept" },
            { headers: { Authorization: `Bearer ${token}` } }
          );

          showToast(`You and ${user.name} are now friends.`);
          break;

        case button.classList.contains("decline-btn"):
          await axios.post(
            `/api/contacts/decline/${requestId}`,
            { action: "decline" },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          showToast(`Request from ${user.name} declined.`);
          break;

        case button.classList.contains("add-btn"):
          await axios.post(
            `/api/contacts/send-request/${userId}`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
          );
          showToast(`Friend request sent to ${user.name}.`);
          break;

        case button.classList.contains("remove-btn"):
          await axios.post(
            `/api/contacts/unfriend/${userId}`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
          );
          showToast(`${user.name} has been unfriended.`);
          break;

        case button.classList.contains("cancel-request-btn"):
          await axios.post(
            `/api/contacts/cancel-request/${userId}`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
          );
          showToast(`Request to ${user.name} cancelled.`);
          break;

        case button.classList.contains("unblock-btn"):
          await axios.post(
            `/api/contacts/unblock/${userId}`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
          );
          showToast(`${user.name} has been unblocked.`);
          break;
      }
      // Refresh all lists after action
      loadContactsData();
    } catch (error) {
      console.error(error);
      showToast(`Action failed. Please try again.`);
    }
  });

  const getUserById = (category, id) =>
    userCache[id] || { id, name: "User" + id, img: "" };

  // --- LOAD CONTACTS FROM API ---
  const BASE_URL = ""; // Set your backend base URL here
  const loadContactsData = async () => {
    const token = sessionStorage.getItem("token");
    if (!token) return;

    const fetchAndRender = async (endpoint, listId, category, dataKey) => {
      try {
        const response = await axios.get(`${BASE_URL}${endpoint}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const users = response.data[dataKey] || [];

        users.forEach((u) => (userCache[u.id] = u));
        renderCategory(listId, users, category);
        // renderCategory(listId, response.data[dataKey] || [], category);
      } catch (error) {
        console.error(`Error loading ${category}:`, error);
        const listEl = document.getElementById(listId);
        if (listEl)
          listEl.innerHTML = `<li><p class="empty-list-message">Could not load data.</p></li>`;
      }
    };

    // Fetch all categories
    await fetchAndRender(
      "/api/contacts/friends",
      "friends-list",
      "friends",
      "friends"
    );
    await fetchAndRender(
      "/api/contacts/received/requests",
      "received-requests-list",
      "receivedRequests",
      "receivedRequests"
    );
    await fetchAndRender(
      "/api/contacts/sent/requests",
      "sent-requests-list",
      "sentRequests",
      "sentRequests"
    );
    await fetchAndRender(
      "/api/contacts/friends/blocked",
      "blocked-users-list",
      "blockedUsers",
      "blockedUsers"
    );
    await fetchAndRender(
      "/api/contacts/friends/suggestions",
      "suggestions-list",
      "availableUsers",
      "availableUsers"
    );
  };

  // --- EXPOSE TO GLOBAL ---
  window.contactsManager = {
    load: loadContactsData,
  };

  // --- INITIAL LOAD ---
  loadContactsData();
});
