document.addEventListener("DOMContentLoaded", () => {
  // In a real app, you would have a login check
  // const token = sessionStorage.getItem("token");
  // if (!token) { window.location.href = "/login"; }

  // =================================================================
  // 1. SAMPLE DATA (Simulates a complete backend response)
  // =================================================================

  const currentUserId = 1; // Simulate being logged in as User 1 (Alex Smith)

  const allUsers = {
      1: { id: 1, name: "Alex Smith", img: "https://placehold.co/50x50/695cfe/ffffff?text=A" },
      2: { id: 2, name: "Bob Johnson", img: "https://placehold.co/50x50/ffa500/ffffff?text=B" },
      3: { id: 3, name: "Charlie Davis", img: "https://placehold.co/50x50/3cb371/ffffff?text=C" },
      4: { id: 4, name: "Diana Lee", img: "https://placehold.co/50x50/ff69b4/ffffff?text=D" },
      5: { id: 5, name: "Eve Patel", img: "https://placehold.co/50x50/20b2aa/ffffff?text=E" },
      6: { id: 6, name: "Frank Miller", img: "https://placehold.co/50x50/778899/ffffff?text=F" },
      7: { id: 7, name: "Grace Thomas", img: "https://placehold.co/50x50/8a2be2/ffffff?text=G" },
      8: { id: 8, name: "Henry Clark", img: "https://placehold.co/50x50/dc143c/ffffff?text=H" },
      9: { id: 9, name: "Ivy Lopez", img: "https://placehold.co/50x50/00008b/ffffff?text=I" },
      10: { id: 10, name: "Jack Wilson", img: "https://placehold.co/50x50/ff8c00/ffffff?text=J" },
  };

  const sampleChats = [
    {
      id: 102, type: "group", name: "Weekend Gamers", img: "https://placehold.co/50x50/4682b4/ffffff?text=W",
      lastMessage: "Who is online for a match tonight?", lastMessageTimestamp: "2025-10-14T18:30:00.000Z"
    },
    {
      id: 3, type: "private", name: "Charlie Davis", img: allUsers[3].img,
      lastMessage: "Sounds good, see you then.", lastMessageTimestamp: "2025-10-14T17:45:00.000Z"
    },
    {
      id: 101, type: "group", name: "Project Phoenix", img: "https://placehold.co/50x50/ff6347/ffffff?text=P",
      lastMessage: "Meeting is rescheduled.", lastMessageTimestamp: "2025-10-13T11:00:00.000Z"
    }
  ];
  
  const sampleGroupDetails = {
    101: {
      id: 101, name: "Project Phoenix", description: "Planning and execution of the Phoenix project.", createdBy: 1,
      members: [
        { ...allUsers[1], GroupMember: { role: 'admin' } },
        { ...allUsers[2], GroupMember: { role: 'member' } },
        { ...allUsers[3], GroupMember: { role: 'member' } },
      ],
    },
    102: {
        id: 102, name: "Weekend Gamers", description: "Coordination for weekend gaming sessions.", createdBy: 4,
        members: [
            { ...allUsers[4], GroupMember: { role: 'admin' } },
            { ...allUsers[1], GroupMember: { role: 'member' } },
        ],
    },
  };

  const sampleContacts = {
    friends: [allUsers[2], allUsers[3], allUsers[7]],
    receivedRequests: [allUsers[4], allUsers[10]],
    sentRequests: [allUsers[5]],
    blockedUsers: [allUsers[6], allUsers[9]],
    availableUsers: [allUsers[8]],
  };


  // =================================================================
  // 2. DOM ELEMENT SELECTORS
  // =================================================================
  const container = document.querySelector(".container");
  const tabs = document.querySelectorAll(".menu-links li");
  const contentPanels = document.querySelectorAll(".content-panel");
  const midsectionHeader = document.getElementById("main-midsection-header");
  const chatListContainer = document.querySelector("#chats-content .chat-list-items");

  // Main Views
  const mainPlaceholder = document.querySelector(".main-placeholder");
  const chatView = document.getElementById("chat-view");
  const statusView = document.querySelector(".status-view");

  // Chat Window Elements
  const chatHeaderName = document.getElementById("chat-header-name");
  const chatHeaderImg = document.getElementById("chat-header-img");
  const messageInput = document.getElementById("message-input");
  const sendBtn = document.getElementById("send-btn");
  const manageGroupBtn = document.getElementById("manage-group-btn");

  // Group Management Modal Elements
  const groupManagementModal = document.getElementById("group-management-modal");
  const closeGroupManagementModalBtn = document.getElementById("close-group-management-modal");
  const editGroupForm = document.getElementById("edit-group-form");
  const editGroupNameInput = document.getElementById("edit-group-name");
  const editGroupDescInput = document.getElementById("edit-group-description");
  const groupMembersList = document.getElementById("group-members-list");
  const openAddMembersBtn = document.getElementById("open-add-members-modal-btn");
  const leaveGroupBtn = document.getElementById("leave-group-btn");
  const deleteGroupBtn = document.getElementById("delete-group-btn");
  const dangerZone = groupManagementModal.querySelector('.danger-zone');

  // Add Members Modal Elements
  const addMembersModal = document.getElementById("add-members-modal");
  const closeAddMembersModalBtn = document.getElementById("close-add-members-modal");
  const addMembersContactList = document.getElementById("add-members-contact-list");
  const confirmAddMembersBtn = document.getElementById("confirm-add-members-btn");

  // Other Panel Selectors
  const profileSettingsPanel = document.getElementById("profile-settings-content");
  const newGroupPanel = document.getElementById("new-group-content");

  let lastActiveTabId = "chats-tab";
  let currentOpenGroupId = null;

  // =================================================================
  // 3. CORE UI & NAVIGATION
  // =================================================================

  const showToast = (message, isError = false) => {
    const toast = document.getElementById("toast-notification");
    if (!toast) return;
    clearTimeout(toast.timer);
    toast.textContent = message;
    toast.className = "show";
    if (isError) toast.classList.add("error");
    toast.timer = setTimeout(() => toast.classList.remove("show", "error"), 3000);
  };

  function hideAllMainPanels() {
    mainPlaceholder?.classList.remove("active");
    chatView?.classList.remove("active");
    statusView?.classList.remove("active");
  }

  function showPanel(panelToShow) {
    midsectionHeader.style.display = "none";
    contentPanels.forEach((p) => p.classList.remove("active"));
    tabs.forEach((t) => t.classList.remove("active"));
    panelToShow.classList.add("active");
  }

  function showMainTabs() {
    contentPanels.forEach((p) => p.classList.remove("active"));
    midsectionHeader.style.display = "block";
    tabs.forEach((t) => t.classList.remove("active"));
    const activeTab = document.getElementById(lastActiveTabId);
    if (activeTab) activeTab.classList.add("active");
    const contentPanel = document.getElementById(lastActiveTabId.replace("-tab", "-content"));
    if (contentPanel) contentPanel.classList.add("active");
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      lastActiveTabId = tab.id;
      showMainTabs();
      if (window.innerWidth <= 768) container.classList.remove("mobile-chat-active");
      if (tab.id === "contacts-tab" && window.contactsManager) window.contactsManager.load();
      if (tab.id === "chats-tab") loadAndRenderAllChats();
    });
  });

  // Dark Mode
  document.querySelector(".toggle-mode button")?.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    document.getElementById("modeIcon").className = isDark ? "bx bx-sun icon" : "bx bx-moon icon";
    const mobileDarkBtn = document.getElementById("mobile-darkmode-btn");
    if (mobileDarkBtn) {
        mobileDarkBtn.querySelector("i").className = isDark ? "bx bx-sun" : "bx bx-moon";
        mobileDarkBtn.querySelector("span").textContent = isDark ? "Light Mode" : "Dark Mode";
    }
  });
  
  // Back buttons
  document.getElementById("back-button-profile")?.addEventListener('click', showMainTabs);
  document.getElementById("back-button-settings")?.addEventListener('click', showMainTabs);
  document.getElementById("back-button-group")?.addEventListener('click', showMainTabs);
  document.querySelectorAll(".mobile-back-btn").forEach(btn => 
    btn.addEventListener('click', () => container.classList.remove("mobile-chat-active"))
  );

  // =================================================================
  // 4. CHAT LIST & CHAT WINDOW LOGIC
  // =================================================================

  const renderChatList = (chats) => {
    chatListContainer.innerHTML = "";
    if (!chats || chats.length === 0) {
      chatListContainer.innerHTML = '<li><p class="empty-list-message">No conversations yet.</p></li>';
      return;
    }
    chats.forEach(chat => {
      const li = document.createElement('li');
      li.className = 'chat';
      li.dataset.chatId = chat.id;
      li.dataset.chatType = chat.type;
      const imageUrl = chat.img || `https://placehold.co/50x50/695cfe/ffffff?text=${chat.name[0].toUpperCase()}`;
      li.innerHTML = `
        <img src="${imageUrl}" alt="${chat.name}'s picture" class="chat-img" />
        <div class="chat-info">
          <h3 class="chat-name">${chat.name}</h3>
          <p class="chat-message">${chat.lastMessage || 'No messages yet'}</p>
        </div>
        <time class="chat-time">${chat.lastMessageTimestamp ? new Date(chat.lastMessageTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</time>
      `;
      chatListContainer.appendChild(li);
    });
  };

  const loadAndRenderAllChats = () => {
    // This is where you would make an API call.
    // For now, we use the sample data directly.
    renderChatList(sampleChats);
  };

  const openChatWindow = (id, type) => {
    hideAllMainPanels();
    chatView.classList.add("active");
    chatView.dataset.chatId = id;
    chatView.dataset.chatType = type;

    const groupData = sampleGroupDetails[id];
    const isGroup = type === 'group' && groupData;
    
    // Check if the current user is an admin of this group
    const membership = isGroup ? groupData.members.find(m => m.id === currentUserId) : null;
    const isUserAdmin = membership && membership.GroupMember.role === 'admin';
    
    manageGroupBtn.style.display = isUserAdmin ? 'block' : 'none';

    // Populate header (using clicked item data as a fallback)
    const clickedItem = chatListContainer.querySelector(`[data-chat-id='${id}']`);
    if (clickedItem) {
        chatHeaderName.textContent = clickedItem.querySelector('.chat-name').textContent;
        chatHeaderImg.src = clickedItem.querySelector('img').src;
    }

    if (window.innerWidth <= 768) container.classList.add("mobile-chat-active");
    console.log(`Opening ${type} chat with ID: ${id}`);
    // Here, you would also fetch and render the message history for this chat
  };

  chatListContainer.addEventListener("click", (e) => {
    const chatItem = e.target.closest(".chat");
    if (chatItem) {
      openChatWindow(chatItem.dataset.chatId, chatItem.dataset.chatType);
    }
  });
  
  sendBtn.addEventListener('click', () => {
    if (messageInput.value.trim() !== '') {
        console.log(`Sending message: ${messageInput.value}`);
        // Add logic to append message to chat body
        messageInput.value = '';
    }
  });


  // =================================================================
  // 5. CONTACTS HUB LOGIC
  // =================================================================
  const contactCategories = document.querySelectorAll(".contact-category");

  function createContactListItem(user, category) {
    const li = document.createElement('li');
    li.className = 'contact-list-item';
    let actions = '';
    switch (category) {
        case 'receivedRequests': actions = `<button class="btn-action btn-accept" title="Accept"><i class='bx bx-check'></i></button><button class="btn-action btn-decline" title="Decline"><i class='bx bx-x'></i></button>`; break;
        case 'availableUsers': actions = `<button class="btn-action" title="Send Request"><i class='bx bx-user-plus'></i></button>`; break;
        case 'friends': actions = `<button class="btn-action btn-decline" title="Unfriend"><i class='bx bx-user-minus'></i></button>`; break;
        case 'sentRequests': actions = `<button class="btn-action btn-decline" title="Cancel Request"><i class='bx bx-x-circle'></i></button>`; break;
        case 'blockedUsers': actions = `<button class="btn-action" title="Unblock"><i class='bx bx-check-shield'></i></button>`; break;
    }
    li.innerHTML = `
        <img src="${user.img}" alt="${user.name}'s picture" class="chat-img" />
        <div class="contact-item-info"><h4>${user.name}</h4></div>
        <div class="contact-item-actions">${actions}</div>
    `;
    li.querySelectorAll('.btn-action').forEach(button => button.addEventListener('click', (e) => {
        e.stopPropagation();
        handleContactAction(button, user, category);
    }));
    return li;
  }

  function handleContactAction(button, user, category) {
    const userIndex = sampleContacts[category].findIndex(u => u.id === user.id);
    if (userIndex === -1) return;

    if (button.title === 'Accept') {
        sampleContacts.friends.push(user);
        sampleContacts.receivedRequests.splice(userIndex, 1);
        showToast(`You and ${user.name} are now friends.`);
    } else if (button.title === 'Send Request') {
        sampleContacts.sentRequests.push(user);
        sampleContacts.availableUsers.splice(userIndex, 1);
        showToast(`Friend request sent to ${user.name}.`);
    } else { // Decline, Unfriend, Cancel, Unblock
        sampleContacts[category].splice(userIndex, 1);
        showToast(`${button.title} action for ${user.name} was successful.`);
    }
    populateAllContactLists();
  }

  function populateAllContactLists() {
    contactCategories.forEach(categoryEl => {
      const category = categoryEl.dataset.category;
      const listEl = categoryEl.querySelector('.contact-list');
      const users = sampleContacts[category] || [];
      listEl.innerHTML = '';
      if (users.length > 0) {
        users.forEach(user => listEl.appendChild(createContactListItem(user, category)));
      } else {
        listEl.innerHTML = '<li><p class="empty-list-message">Nothing to show.</p></li>';
      }
      const badge = categoryEl.querySelector('.contact-badge');
      if (badge) {
        badge.textContent = users.length;
        badge.style.display = users.length > 0 ? 'inline-flex' : 'none';
      }
    });
  }

  contactCategories.forEach(categoryEl => {
    categoryEl.addEventListener("click", (e) => {
      if (e.target.closest(".btn-action")) return;
      const isActive = categoryEl.classList.contains("active");
      contactCategories.forEach(el => el.classList.remove("active"));
      if (!isActive) categoryEl.classList.add("active");
    });
  });

  window.contactsManager = { load: populateAllContactLists };

  // =================================================================
  // 6. GROUP MANAGEMENT LOGIC
  // =================================================================
  function openGroupManagementModal(groupId) {
    currentOpenGroupId = groupId;
    const groupData = sampleGroupDetails[groupId];
    if (!groupData) return showToast("Could not load group data.", true);

    editGroupNameInput.value = groupData.name;
    editGroupDescInput.value = groupData.description;

    const currentUserMembership = groupData.members.find(m => m.id === currentUserId);
    const isUserAdmin = currentUserMembership?.GroupMember.role === 'admin';

    groupMembersList.innerHTML = "";
    groupData.members.forEach(member => {
      const li = document.createElement("li");
      li.className = "contact-list-item";
      li.dataset.userId = member.id;
      let actions = '';
      if (isUserAdmin && member.id !== currentUserId && member.id !== groupData.createdBy) {
        actions = (member.GroupMember.role === 'admin')
          ? `<button class="btn-action demote-btn">Demote</button>`
          : `<button class="btn-action promote-btn">Promote</button>`;
        actions += `<button class="btn-action btn-decline remove-member-btn">Remove</button>`;
      }
      li.innerHTML = `
        <img src="${member.img}" class="chat-img">
        <div class="contact-item-info">
          <h4>${member.name} ${member.id === currentUserId ? '(You)' : ''}</h4>
          <span class="member-role">${member.GroupMember.role}${member.id === groupData.createdBy ? ' (Creator)' : ''}</span>
        </div>
        <div class="contact-item-actions">${actions}</div>
      `;
      groupMembersList.appendChild(li);
    });
    
    openAddMembersBtn.style.display = isUserAdmin ? 'flex' : 'none';
    dangerZone.style.display = groupData.createdBy === currentUserId ? 'block' : 'none';
    groupManagementModal.classList.add("active");
  }
  
  function openAddMembersModal() {
    const groupData = sampleGroupDetails[currentOpenGroupId];
    const currentMemberIds = new Set(groupData.members.map(m => m.id));
    const availableFriends = sampleContacts.friends.filter(friend => !currentMemberIds.has(friend.id));

    addMembersContactList.innerHTML = "";
    if (availableFriends.length > 0) {
        availableFriends.forEach(friend => {
            addMembersContactList.innerHTML += `
              <li class="chat">
                <img src="${friend.img}" class="chat-img" />
                <div class="chat-info"><h3 class="chat-name">${friend.name}</h3></div>
                <input type="checkbox" class="contact-checkbox" data-user-id="${friend.id}">
              </li>`;
        });
    } else {
        addMembersContactList.innerHTML = '<li><p class="empty-list-message">All friends are in the group.</p></li>';
    }
    addMembersModal.classList.add("active");
  }

  manageGroupBtn.addEventListener("click", () => {
    const groupId = chatView.dataset.chatId;
    if (groupId) openGroupManagementModal(parseInt(groupId, 10));
  });

  closeGroupManagementModalBtn.addEventListener("click", () => groupManagementModal.classList.remove("active"));
  closeAddMembersModalBtn.addEventListener("click", () => addMembersModal.classList.remove("active"));
  openAddMembersBtn.addEventListener("click", openAddMembersModal);

  editGroupForm.addEventListener("submit", e => {
    e.preventDefault();
    sampleGroupDetails[currentOpenGroupId].name = editGroupNameInput.value.trim();
    sampleGroupDetails[currentOpenGroupId].description = editGroupDescInput.value.trim();
    showToast("Group details saved!");
    // You would refresh the main chat list here
  });

  groupMembersList.addEventListener("click", e => {
      const button = e.target.closest("button");
      if (!button) return;
      const li = button.closest(".contact-list-item");
      const userId = parseInt(li.dataset.userId, 10);
      const member = sampleGroupDetails[currentOpenGroupId].members.find(m => m.id === userId);

      if (button.classList.contains("remove-member-btn")) {
          sampleGroupDetails[currentOpenGroupId].members = sampleGroupDetails[currentOpenGroupId].members.filter(m => m.id !== userId);
          showToast(`${member.name} was removed.`);
      } else if (button.classList.contains("promote-btn")) {
          member.GroupMember.role = 'admin';
          showToast(`${member.name} is now an admin.`);
      } else if (button.classList.contains("demote-btn")) {
          member.GroupMember.role = 'member';
          showToast(`${member.name} is now a member.`);
      }
      openGroupManagementModal(currentOpenGroupId); // Refresh modal
  });
  
  leaveGroupBtn.addEventListener('click', () => { showToast("You left the group."); groupManagementModal.classList.remove('active'); });
  deleteGroupBtn.addEventListener('click', () => { showToast("Group deleted."); groupManagementModal.classList.remove('active'); });

  confirmAddMembersBtn.addEventListener("click", () => {
      const selected = addMembersContactList.querySelectorAll('input:checked');
      if (selected.length === 0) return showToast("No members selected.", true);
      
      selected.forEach(checkbox => {
          const user = allUsers[checkbox.dataset.userId];
          sampleGroupDetails[currentOpenGroupId].members.push({ ...user, GroupMember: { role: 'member' } });
      });
      
      showToast(`${selected.length} member(s) added.`);
      addMembersModal.classList.remove("active");
      openGroupManagementModal(currentOpenGroupId);
  });

  // --- New Group Panel ---
  document.getElementById('menu-new-group')?.addEventListener('click', () => showPanel(newGroupPanel));
  document.getElementById('mobile-new-group')?.addEventListener('click', () => {
      document.getElementById('mobile-menu').classList.remove('active');
      showPanel(newGroupPanel);
  });

  // =================================================================
  // 7. INITIALIZATION
  // =================================================================
  loadAndRenderAllChats();
  populateAllContactLists(); // Initial load for contacts tab
});
