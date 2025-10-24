document.addEventListener("DOMContentLoaded", async () => {
  // ================== DOM ELEMENTS ==================
  const chatList = document.querySelector(".chat-list-items");
  const chatBody = document.getElementById("chat-body");
  const chatInput = document.getElementById("message-input");
  const sendBtn = document.getElementById("send-btn");
  const chatHeaderName = document.getElementById("chat-header-name");
  const chatHeaderImg = document.getElementById("chat-header-img");
  const attachFileBtn = document.getElementById("attach-file-btn");
  const chatFileInput = document.getElementById("chat-file-input");
  // At the top of sendMessages.js
  const groupManagementPanel = document.getElementById(
    "group-management-panel"
  );
  const emojiBtn = document.getElementById("emoji-btn"); // Your original button
  const sharedEmojiPicker = document.getElementById("shared-emoji-picker");
  const deleteModal = document.getElementById("delete-modal");
  const cancelDeleteBtn = document.getElementById("cancel-delete-btn");
  const deleteForMeBtn = document.getElementById("delete-for-me-btn");
  const deleteForEveryoneBtn = document.getElementById(
    "delete-for-everyone-btn"
  );
  const chatViewContainer = document.getElementById("chat-view");
  const placeholder = document.querySelector(".main-placeholder");
  const container = document.querySelector(".container");
  const toast = document.getElementById("toast-notification");

  // ================== GLOBAL CLICK HANDLER (FOR CLOSING POPUPS) ==================
  document.addEventListener("click", (e) => {
    // --- Logic for closing the Emoji Picker ---
    const isEmojiButton = e.target.closest("#emoji-btn");
    const isReactionButton = e.target.closest(".add-reaction-btn");
    const isInsidePicker = e.target.closest("#shared-emoji-picker");

    // If the click is NOT on any of the buttons that open the picker,
    // and NOT inside the picker itself, then hide it.
    if (!isEmojiButton && !isReactionButton && !isInsidePicker) {
      if (sharedEmojiPicker.style.display === "block") {
        sharedEmojiPicker.style.display = "none";
        currentPickerMode = null;
      }
    }

    // --- Logic for closing Message Option Menus ---
    const isInsideOptionsMenu = e.target.closest(".message-options");

    // Find all currently open menus
    const openMenus = document.querySelectorAll(".message-menu.active");

    openMenus.forEach((menu) => {
      // If the click was NOT inside the parent of this specific open menu, close it.
      // This allows you to open one menu while another is already open.
      if (!menu.parentElement.contains(e.target)) {
        menu.classList.remove("active");
      }
    });
  });
  // ================== VARIABLES ==================
  window.myUserId = null;
  window.currentChatUser = null;
  let currentChatType = "individual"; // 'individual' or 'group'
  let editingMessage = null;
  let messageToDelete = null;
  window.chatItems = [];
  let allUsers = [];
  let allGroups = [];
  let pollInterval;
  let currentPickerMode = null; // Can be 'composer' or 'reaction'
  let currentMessageIdForReaction = null;
  let currentSocketRoom = null;
  let typingTimer; // Timer to detect when typing has stopped
  let isTyping = false;
  const TYPING_TIMER_LENGTH = 1500; // 1.5 seconds
  const usersTyping = new Map();
  // Assume BASE_URL is defined globally, e.g., const BASE_URL = 'http://localhost:3000';
  const token = sessionStorage.getItem("token");
  if (!token) {
    alert("You must be logged in");
    window.location.href = "/login";
    return;
  }
  function updateChatListLastMessage(message) {
    const chatId =
      message.groupId ||
      (message.senderId === window.myUserId
        ? message.receiverId
        : message.senderId);
    const chatItemEl = chatList.querySelector(`.chat[data-id='${chatId}']`);

    if (chatItemEl) {
      const lastMessageEl = chatItemEl.querySelector(".chat-message");

      let lastMessageText = "";
      if (message.type === "text") {
        lastMessageText = message.message;
      } else if (message.type === "image") {
        lastMessageText = "📷 Image";
      } else if (message.type === "file") {
        lastMessageText = "📎 File";
      }
      lastMessageEl.textContent = lastMessageText;

      // Move the chat item to the top of the list
      chatList.prepend(chatItemEl);
    }
  }
  // ================== INITIALIZE WEBSOCKET CONNECTION ==================
  const socket = io({
    // The 'auth' option is the standard way to send credentials.
    auth: {
      token: token, // Send the JWT token from sessionStorage
    },
  });
  // (Optional but HIGHLY Recommended) Listen for connection errors
  socket.on("connect_error", (err) => {
    // This will catch errors from the server, like an invalid token
    console.error("WebSocket connection error:", err.message);
    if (err.message === "Authentication error") {
      alert("Your session has expired. Please log in again.");
      window.location.href = "/login"; // Redirect to login
    }
  });
  socket.on("newMessage", (newMessage) => {
    // 1. Don't do anything for our own messages
    if (newMessage.senderId === window.myUserId) {
      return;
    }

    // 2. Check if the message is for the chat we are currently looking at
    const isForCurrentChat =
      (currentChatType === "group" &&
        window.currentChatUser && // Safety check
        newMessage.groupId === window.currentChatUser.id) ||
      (currentChatType === "individual" &&
        window.currentChatUser && // Safety check
        newMessage.senderId === window.currentChatUser.id);

    if (isForCurrentChat) {
      // If chat is open, just append the message
      appendMessage(newMessage);

      // --- THIS IS THE FIX ---
      // Tell the server we have read this message *immediately*
      // because the chat is already open. This triggers Fix #1.
      socket.emit("markChatAsRead", {
        chatId: window.currentChatUser.id,
        chatType: currentChatType,
      });
      // --- END OF FIX ---
    }

    // 3. ALWAYS update the last message preview in the chat list.
    updateChatListLastMessage(newMessage);
  });
  socket.on("messageEdited", (updatedMessage) => {
    // Find the message element on the screen using its ID
    const messageEl = document.querySelector(
      `.message[data-message-id='${updatedMessage.id}']`
    );

    if (messageEl) {
      // Find the specific content part of the message and update its text
      const messageContentEl = messageEl.querySelector(".message-content");
      if (messageContentEl) {
        messageContentEl.textContent = updatedMessage.message;
      }

      // Also update the message in our local data array
      if (window.currentChatUser && window.currentChatUser.messages) {
        const messageIndex = window.currentChatUser.messages.findIndex(
          (m) => m.id === updatedMessage.id
        );
        if (messageIndex > -1) {
          window.currentChatUser.messages[messageIndex].message =
            updatedMessage.message;
        }
      }
    }
  });
  socket.on("reactionAdded", ({ messageId, reaction }) => {
    // Don't update for the user who sent it, as their UI is already updated.
    if (reaction.userId === window.myUserId) return;

    const messageEl = document.querySelector(
      `.message[data-message-id='${messageId}']`
    );
    if (!messageEl) return;

    // Find or create the reactions container
    let reactionsContainer = messageEl.querySelector(".message-reactions");
    if (!reactionsContainer) {
      reactionsContainer = document.createElement("div");
      reactionsContainer.className = "message-reactions";
      messageEl
        .querySelector(".message-content")
        .insertAdjacentElement("afterend", reactionsContainer);
    }

    // Find or create the specific reaction bubble
    let bubble = reactionsContainer.querySelector(
      `.reaction-bubble[data-reaction='${reaction.reaction}']`
    );
    if (bubble) {
      const countEl = bubble.querySelector(".reaction-count");
      countEl.textContent = parseInt(countEl.textContent) + 1;
    } else {
      bubble = document.createElement("div");
      bubble.className = "reaction-bubble";
      bubble.dataset.reaction = reaction.reaction;
      bubble.innerHTML = `<span>${reaction.reaction}</span><span class="reaction-count">1</span>`;
      reactionsContainer.appendChild(bubble);
    }
  });
  socket.on("reactionRemoved", ({ messageId, reaction, userId }) => {
    // Don't update for the user who sent it.
    if (userId === window.myUserId) return;

    const messageEl = document.querySelector(
      `.message[data-message-id='${messageId}']`
    );
    if (!messageEl) return;

    const bubble = messageEl.querySelector(
      `.reaction-bubble[data-reaction='${reaction}']`
    );
    if (bubble) {
      const countEl = bubble.querySelector(".reaction-count");
      const newCount = parseInt(countEl.textContent) - 1;
      if (newCount > 0) {
        countEl.textContent = newCount;
      } else {
        bubble.remove(); // Remove the bubble if the count is zero
      }
    }
  });
  socket.on("messageDeleted", ({ messageId, chatType }) => {
    // This event only fires for "Delete for Everyone",
    // so we just need to find the message and remove it from the screen.
    const messageEl = document.querySelector(
      `.message[data-message-id='${messageId}']`
    );
    if (messageEl) {
      messageEl.remove();
    }
  });
  socket.on("newFriendRequest", (notification) => {
    // 1. Show a toast popup
    window.showToast(`${notification.senderName} sent you a friend request!`);

    // 2. Add a visual indicator to the "Contacts" tab
    const contactsTab = document.getElementById("contacts-tab");
    if (contactsTab) {
      let badge = contactsTab.querySelector(".notification-badge");
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "notification-badge";
        // Make sure the button is positioned relative for this to work
        contactsTab.querySelector("button").style.position = "relative";
        contactsTab.querySelector("button").appendChild(badge);
      }
      badge.textContent = "!"; // Or you can keep a count
    }
  });
  socket.on("unreadCountUpdate", ({ chatId, newCount }) => {
    const chatItemEl = document.querySelector(`.chat[data-id='${chatId}']`);
    if (!chatItemEl) return;

    let badge = chatItemEl.querySelector(".notification-badge");
    if (!badge) {
      // Create badge if it doesn't exist
      badge = document.createElement("span");
      badge.className = "notification-badge";
      chatItemEl.querySelector(".chat-info").appendChild(badge);
    }

    if (newCount > 0) {
      // If there's a count, show it
      badge.textContent = newCount;
      badge.style.display = "flex"; // Use 'flex' or 'block'
    } else {
      // If the count is 0, hide the badge
      badge.textContent = "";
      badge.style.display = "none";
    }
  });
  socket.on("messagesRead", ({ chatId, readBy }) => {
    // Check if the user is currently looking at the chat that just got read
    if (window.currentChatUser && window.currentChatUser.id === chatId) {
      // Find all message DIVs that are sent but not yet read
      const unreadMessages = document.querySelectorAll(
        ".message.sent:not(.read)"
      );

      unreadMessages.forEach((msgDiv) => {
        msgDiv.classList.add("read");

        // --- THIS IS THE FIX ---
        // Find the status span inside it and change it
        const statusEl = msgDiv.querySelector(".message-status");
        if (statusEl) {
          statusEl.textContent = "✓✓";
          statusEl.classList.remove("sent");
          statusEl.classList.add("read");
        }
        // --- END OF FIX ---
      });
    }
  });
  socket.on("friendRequestAccepted", ({ message, newFriend }) => {
    window.showToast(message);

    // Add the new friend to the raw data array
    allUsers.push(newFriend);

    // Add them to the array that gets rendered
    const friendWithType = { ...newFriend, type: "individual", unreadCount: 0 };
    chatItems.push(friendWithType);

    // Re-render the chat list
    window.renderChatList();
  });
  socket.on("newFriendAdded", ({ message, newFriend }) => {
    window.showToast(message);

    // Add the new friend to the raw data array
    allUsers.push(newFriend);

    // Add them to the array that gets rendered
    const friendWithType = { ...newFriend, type: "individual", unreadCount: 0 };
    chatItems.push(friendWithType);

    // Re-render the chat list
    window.renderChatList();
  });
  socket.on("addedToGroup", (newGroup) => {
    // 1. Show a toast notification
    window.showToast(`You've been added to the group: ${newGroup.name}`);

    // 2. Add the new group to our local data arrays
    allGroups.push(newGroup);
    chatItems.push(newGroup); // The 'newGroup' object already has type: 'group'

    // 3. Re-render the chat list
    window.renderChatList();
  });
  socket.on("userIsTyping", ({ chatId, userName }) => {
    // Only show if it's for the current chat
    if (window.currentChatUser && window.currentChatUser.id === chatId) {
      // Add user and set a timer to auto-remove them (as a fallback)
      if (usersTyping.has(userName)) {
        clearTimeout(usersTyping.get(userName)); // Clear old timer
      }
      const timer = setTimeout(() => {
        usersTyping.delete(userName);
        updateTypingIndicator();
      }, 3000); // Auto-remove after 3 seconds

      usersTyping.set(userName, timer);
      updateTypingIndicator();
    }
  });
  socket.on("userStoppedTyping", ({ chatId, userName }) => {
    // Only clear if it's for the current chat
    if (window.currentChatUser && window.currentChatUser.id === chatId) {
      if (usersTyping.has(userName)) {
        clearTimeout(usersTyping.get(userName)); // Clear the auto-remove timer
        usersTyping.delete(userName);
        updateTypingIndicator();
      }
    }
  });
  socket.on("userOnline", ({ userId }) => {
    // A user came online
    updateUserStatus(userId, true);
  });
  socket.on("userOffline", ({ userId }) => {
    // A user went offline
    updateUserStatus(userId, false);
  });
  socket.on("removedFromGroup", ({ groupId }) => {
    // 1. Show a toast notification
    window.showToast("You have been removed from a group.");
    const idToCompare = parseInt(groupId);
    // 2. Remove the group from the local data arrays
    chatItems = chatItems.filter(
      (item) => !(item.type === "group" && item.id === idToCompare)
    );
    allGroups = allGroups.filter((group) => group.id !== idToCompare);

    // 3. Re-render the chat list to make it disappear
    window.renderChatList();

    // 4. CRITICAL: Check if it was the chat you're currently viewing
    if (currentChatType === "group" && window.currentChatUser.id === groupId) {
      // It was. Close the chat window and show the placeholder.
      chatView.classList.remove("active");
      placeholder.classList.add("active");
      window.currentChatUser = null;
      currentChatType = null;
    }
  });
  // ================== FETCH LOGGED-IN USER ==================
  try {
    const response = await axios.get(`${BASE_URL}/api/user/profile/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    window.myUserId = Number(response.data.userData.id);
  } catch (err) {
    console.error(
      "Error fetching user info:",
      err.response?.data || err.message
    );
    alert("Session expired. Please log in again.");
    sessionStorage.removeItem("token");
    window.location.href = "/login";
    return;
  }

  // ================== INFINITE SCROLL / LOAD OLDER MESSAGES ==================
  chatViewContainer.addEventListener("scroll", async () => {
    if (
      chatViewContainer.scrollTop === 0 &&
      window.currentChatUser &&
      !window.currentChatUser.loadedAll
    ) {
      const firstMessageId = window.currentChatUser.messages[0]?.id;
      if (!firstMessageId) return;

      try {
        const res = await axios.get(
          `${BASE_URL}/${
            currentChatType === "individual"
              ? "api/chat/fetch"
              : "api/group/messages"
          }/${window.currentChatUser.id}?before=${firstMessageId}&limit=10`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        const olderMessages = res.data || [];
        if (olderMessages.length === 0) {
          window.currentChatUser.loadedAll = true;
          return;
        }

        const currentScrollHeight = chatBody.scrollHeight;
        window.currentChatUser.messages.unshift(...olderMessages);
        olderMessages.reverse().forEach((msg) => prependMessage(msg));
        chatBody.scrollTop = chatBody.scrollHeight - currentScrollHeight;
      } catch (err) {
        console.error("Error loading older messages:", err);
      }
    }
  });

  const prependMessage = (msgObj) => {
    const messageElement = createMessageElement(msgObj);
    chatBody.prepend(messageElement);
  };

  // ================== RENDER CHAT LIST ==================
  window.renderChatList = () => {
    chatList.innerHTML = "";
    chatItems.forEach((item) => {
      const li = document.createElement("li");
      li.className = "chat";
      li.dataset.id = item.id;
      li.dataset.name = item.name;
      li.dataset.img =
        item.img ||
        `https://placehold.co/50x50/695cfe/ffffff?text=${item.name[0].toUpperCase()}`;
      li.dataset.type = item.type;

      const lastMessage =
        item.messages && item.messages.length
          ? item.messages[item.messages.length - 1]
          : null;

      let lastMessageText = "No messages yet";
      if (lastMessage) {
        if (lastMessage.type === "text") {
          lastMessageText = lastMessage.message;
        } else if (lastMessage.type === "image") {
          lastMessageText = "📷 Image";
        } else if (lastMessage.type === "file") {
          lastMessageText = "📎 File";
        }
      }

      li.innerHTML = `
      <img src="${li.dataset.img}" alt="${item.name}" class="chat-img" />
      <div class="chat-info">
        <h3 class="chat-name">${item.name}</h3>
        <p class="chat-message">${lastMessageText}</p>
      </div>
    `;

      li.addEventListener("click", () => {
        if (item.type === "individual") {
          selectChat(item.id);
        } else {
          openGroupChat(item);
        }
      });
      chatList.appendChild(li);
    });
  };

  // ================== INITIALIZE CHAT DATA ==================
  // In sendMessages.js
  const initializeChatData = async () => {
    try {
      const [usersResponse, groupsResponse] = await Promise.all([
        axios.get(`${BASE_URL}/api/contacts/friends`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${BASE_URL}/api/group/fetch`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      // --- START OF FIX ---
      // Correctly access the .friends array from the response object
      allUsers = usersResponse.data.friends || [];
      allGroups = groupsResponse.data || [];
      // --- END OF FIX ---

      const usersWithType = allUsers.map((u) => ({ ...u, type: "individual" }));
      const groupsWithType = allGroups.map((g) => ({ ...g, type: "group" }));

      chatItems = [...usersWithType, ...groupsWithType];
      renderChatList(); // This will now work correctly
      socket.emit("getOnlineUsers", (onlineIds) => {
        onlineIds.forEach((userId) => {
          // This function must also be in your file
          updateUserStatus(userId, true);
        });
      });
    } catch (err) {
      console.error("Error initializing chat data:", err);
    }
  };

  await initializeChatData();
  function togglePicker(mode, messageId = null) {
    if (
      sharedEmojiPicker.style.display === "block" &&
      currentPickerMode === mode
    ) {
      sharedEmojiPicker.style.display = "none";
      currentPickerMode = null;
    } else {
      sharedEmojiPicker.style.display = "block";
      currentPickerMode = mode;
      // Apply special positioning for reactions
      sharedEmojiPicker.classList.toggle("for-reactions", mode === "reaction");
      if (mode === "reaction") {
        currentMessageIdForReaction = messageId;
      }
    }
  }
  emojiBtn.addEventListener("click", () => {
    togglePicker("composer");
  });
  sharedEmojiPicker.addEventListener("emoji-click", async (event) => {
    const emoji = event.detail.unicode;

    if (currentPickerMode === "composer") {
      // If we're composing, add emoji to the input field
      chatInput.value += emoji;
    } else if (currentPickerMode === "reaction") {
      // If we're reacting, call the API
      if (currentMessageIdForReaction) {
        await addReaction(currentMessageIdForReaction, emoji);
        // Ideally, update UI via Socket.IO
      }
    }

    // Hide the picker and reset state after any action
    sharedEmojiPicker.style.display = "none";
    currentPickerMode = null;
    currentMessageIdForReaction = null;
  });
  // ================== SELECT CHAT / GROUP ==================
  const selectChat = async (userId) => {
    currentChatType = "individual";
    // ADD THIS LINE
    window.hideAdminFeatures();
    window.currentChatUser = chatItems.find(
      (item) => item.type === "individual" && item.id === userId
    );
    if (!window.currentChatUser) return;
    await openChat(window.currentChatUser);
  };

  const openGroupChat = async (group) => {
    currentChatType = "group";
    window.currentChatUser = group;
    window.initializeAdminFeatures(group.id);
    await openChat(window.currentChatUser);
  };

  // In sendMessages.js

  const openChat = async (chatEntity) => {
    // --- 1. SET GLOBAL STATE ---
    currentChatType = chatEntity.type;
    window.currentChatUser = chatEntity;

    // --- 2. RESET TYPING & UI ---
    usersTyping.clear();
    updateTypingIndicator();
    placeholder.classList.remove("active");
    chatViewContainer.classList.add("active");
    groupManagementPanel.classList.remove("active");

    if (window.innerWidth <= 768) {
      container.classList.add("mobile-chat-active");
    }

    // --- 3. MANAGE SOCKET ROOMS ---
    if (currentSocketRoom) {
      socket.emit("leaveGroup", { groupId: currentSocketRoom.split("-")[1] });
      currentSocketRoom = null;
    }
    if (chatEntity.type === "group") {
      const groupRoom = `group-${chatEntity.id}`;
      socket.emit("joinGroup", { groupId: chatEntity.id });
      currentSocketRoom = groupRoom;
    }

    // --- 4. MARK AS READ ---
    socket.emit("markChatAsRead", {
      chatId: chatEntity.id,
      chatType: chatEntity.type, // This was already correct
    });

    // Optimistic UI for badge
    const chatItemEl = document.querySelector(
      `.chat[data-id='${chatEntity.id}']`
    );
    if (chatItemEl) {
      const badge = chatItemEl.querySelector(".notification-badge");
      if (badge) {
        badge.style.display = "none";
      }
    }

    // --- 5. POPULATE HEADER & CLEAR CHAT ---
    chatEntity.loadedAll = false;
    chatHeaderName.textContent = chatEntity.name;
    chatHeaderImg.src =
      chatEntity.img ||
      `https://placehold.co/50x50/695cfe/ffffff?text=${chatEntity.name[0].toUpperCase()}`;
    chatBody.innerHTML = "";
    clearInterval(pollInterval);

    // --- 6. FETCH MESSAGE HISTORY (THIS IS THE FIX) ---
    try {
      // This URL logic is now safe and uses the correct type
      const url = `${BASE_URL}/api/${
        chatEntity.type === "individual" ? "chat/fetch" : "group/messages"
      }/${chatEntity.id}`;

      const res = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      chatEntity.messages = res.data || [];
      loadMessages(chatEntity.messages);
    } catch (err) {
      console.error(
        "Error fetching messages:",
        err.response?.data?.message || err.message
      );
    }
  };

  // ================== CREATE MESSAGE ELEMENT ==================
  // MODIFIED to correctly handle file URLs from the backend
  const createMessageElement = (msgObj) => {
    // --- FIX 1: Use window.myUserId (not myUserId) ---
    const isSent = msgObj.senderId === window.myUserId;
    const messageClass = isSent ? "sent" : "received";

    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${messageClass}`;
    messageDiv.dataset.messageId = msgObj.id;

    // --- FIX 2: Add Time & Status Logic ---
    const messageTime = new Date(msgObj.createdAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    let statusHTML = "";
    if (isSent) {
      if (msgObj.status === "read") {
        statusHTML = '<span class="message-status read">✓✓</span>';
      } else if (msgObj.status === "sent") {
        statusHTML = '<span class="message-status sent">✓</span>';
      } else if (msgObj.status === "sending") {
        statusHTML = '<span class="message-status sending">🕒</span>';
      }
    }
    // --- (End of new logic) ---

    // (All your existing logic for reactions, options, and content is perfect)
    let reactionsHTML = "";
    const reactions =
      msgObj.MessageReactions || msgObj.GroupMessageReactions || [];

    if (reactions.length > 0) {
      const reactionGroups = reactions.reduce((acc, reaction) => {
        acc[reaction.reaction] = (acc[reaction.reaction] || 0) + 1;
        return acc;
      }, {});

      reactionsHTML = `<div class="message-reactions">`;
      for (const [emoji, count] of Object.entries(reactionGroups)) {
        const userHasReacted = reactions.some(
          (r) => r.userId === window.myUserId && r.reaction === emoji
        );
        const reactedClass = userHasReacted ? "user-reacted" : "";
        reactionsHTML += `<div class="reaction-bubble ${reactedClass}" data-reaction="${emoji}">
                                <span>${emoji}</span>
                                <span class="reaction-count">${count}</span>
                              </div>`;
      }
      reactionsHTML += `</div>`;
    }

    let optionsHTML = "";
    if (isSent) {
      // <-- Use isSent
      optionsHTML = `
        <div class="message-options">
          <button class="message-options-btn"><i class='bx bx-chevron-down'></i></button>
          <div class="message-menu">
            ${
              msgObj.type === "text"
                ? '<button class="edit-msg-btn">Edit</button>'
                : ""
            }
            <button class="delete-msg-btn">Delete</button>
          </div>
        </div>`;
    }

    let contentHTML = "";
    const getContentUrl = (contentPath) => {
      if (!contentPath) return "";
      return contentPath.startsWith("http")
        ? contentPath
        : `${BASE_URL}${contentPath}`;
    };
    if (msgObj.type === "image") {
      const imageUrl = getContentUrl(msgObj.content);
      contentHTML = `<img src="${imageUrl}" class="chat-attached-image" alt="User uploaded image" />`;
    } else if (msgObj.type === "file") {
      const fileUrl = getContentUrl(msgObj.content);
      const fileName = fileUrl.split("/").pop();
      contentHTML = `
          <a href="${fileUrl}" target="_blank" class="file-message-container" download>
            <i class='bx bxs-file-blank file-icon'></i>
            <div class="file-info">
              <span class="file-name">${fileName}</span>
            </div>
          </a>`;
    } else {
      contentHTML = `<p>${msgObj.message}</p>`; // Wrap text in <p> for styling
    }
    // --- (End of existing logic) ---

    // --- FIX 3: New innerHTML structure ---
    messageDiv.innerHTML = `
      <div class="message-content">
        ${contentHTML}
        <div class="message-meta">
          <span class="message-time">${messageTime}</span>
          ${statusHTML}
        </div>
      </div>
      ${reactionsHTML}
      ${optionsHTML}
      <button class="add-reaction-btn" aria-label="Add reaction">
          <i class='bx bx-smile'></i>
      </button>
    `;
    // --- (End of new structure) ---

    // (All your existing event listeners for options/delete are perfect)
    if (isSent) {
      // <-- Use isSent
      const optionsBtn = messageDiv.querySelector(".message-options-btn");
      const menu = messageDiv.querySelector(".message-menu");
      optionsBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        menu.classList.toggle("active");
      });

      const editBtn = messageDiv.querySelector(".edit-msg-btn");
      if (editBtn) {
        editBtn.addEventListener("click", () => {
          editingMessage = messageDiv;
          chatInput.value = msgObj.message;
          chatInput.focus();
          menu.classList.remove("active");
        });
      }

      const deleteBtn = messageDiv.querySelector(".delete-msg-btn");
      deleteBtn.addEventListener("click", () => {
        messageToDelete = messageDiv;
        deleteModal.classList.add("active");
        menu.classList.remove("active");
      });
    }

    return messageDiv;
  };

  // ================== LOAD & APPEND MESSAGES ==================
  const loadMessages = (messages) => {
    chatBody.innerHTML = "";
    messages.forEach((msg) => appendMessage(msg, false));
    chatBody.scrollTop = chatBody.scrollHeight;
  };

  const appendMessage = (msgObj, scroll = true) => {
    const messageElement = createMessageElement(msgObj);
    chatBody.appendChild(messageElement);
    if (scroll) {
      chatBody.scrollTop = chatBody.scrollHeight;
    }
  };
  // --- 2. Create a helper function to update the UI ---
  function updateUserStatus(userId, isOnline) {
    // Find them in the chat list
    const chatItemEl = document.querySelector(`.chat[data-id='${userId}']`);
    if (chatItemEl) {
      if (isOnline) {
        chatItemEl.classList.add("online");
      } else {
        chatItemEl.classList.remove("online");
      }
    }

    // Update the header if they are the current chat partner
    if (window.currentChatUser && window.currentChatUser.id === userId) {
      const headerStatusEl = document.querySelector("#chat-header-info p");
      if (headerStatusEl) {
        headerStatusEl.textContent = isOnline ? "online" : "offline";
        headerStatusEl.className = isOnline ? "online" : "offline";
      }
    }
  }
  // Helper function to update the typing indicator text
  function updateTypingIndicator() {
    const typingEl = document.getElementById("chat-header-typing");
    if (!typingEl) return;

    const typers = Array.from(usersTyping.keys()); // Get just the names

    if (typers.length === 0) {
      typingEl.textContent = "";
      typingEl.style.display = "none";
    } else if (typers.length === 1) {
      typingEl.textContent = `${typers[0]} is typing...`;
      typingEl.style.display = "block";
    } else if (typers.length === 2) {
      typingEl.textContent = `${typers[0]} and ${typers[1]} are typing...`;
      typingEl.style.display = "block";
    } else {
      typingEl.textContent = "Several people are typing...";
      typingEl.style.display = "block";
    }
  }
  // ================== HANDLE SENT/EDITED/RECEIVED MESSAGES ==================
  const handleSentOrEditedMessage = (msgObj) => {
    if (editingMessage) {
      const idx = window.currentChatUser.messages.findIndex(
        (m) => m.id === msgObj.id
      );
      if (idx !== -1) window.currentChatUser.messages[idx] = msgObj;
      editingMessage.replaceWith(createMessageElement(msgObj));
      editingMessage = null;
    } else {
      window.currentChatUser.messages.push(msgObj);
      appendMessage(msgObj);
    }
    chatInput.value = "";
    updateChatListLastMessage(msgObj); // Update last message in chat list
  };

  // ================== SEND / EDIT MESSAGE (TEXT ONLY) ==================
  // In sendMessages.js

  // This is the new, combined function that handles BOTH sending and editing.
  const processMessage = async () => {
    if (!window.currentChatUser) {
      console.error("Cannot send message, no active chat selected.");
      return;
    }
    const text = chatInput.value.trim();
    if (!text) return;

    if (editingMessage) {
      // --- Logic for EDITING ---
      const messageId = parseInt(editingMessage.dataset.messageId);
      const payload = {
        messageId: messageId,
        message: text,
        chatType: currentChatType,
        ...(currentChatType === "individual" && {
          receiverId: window.currentChatUser.id,
        }),
        ...(currentChatType === "group" && {
          groupId: window.currentChatUser.id,
        }),
      };
      socket.emit("editMessage", payload);

      const messageContentEl =
        editingMessage.querySelector(".message-content p");
      if (messageContentEl) {
        messageContentEl.textContent = text;
      }
    } else {
      // --- Logic for SENDING a new message ---
      const tempId = `temp-${Date.now()}`;
      const messagePayload = {
        message: text,
        type: "text",
        ...(currentChatType === "individual" && {
          receiverId: window.currentChatUser.id,
        }),
        ...(currentChatType === "group" && {
          groupId: window.currentChatUser.id,
        }),
      };

      const tempMessageObject = {
        id: tempId,
        senderId: window.myUserId,
        message: text,
        type: "text",
        createdAt: new Date().toISOString(),
        status: "sending", // <-- This creates the 🕒
      };

      appendMessage(tempMessageObject);

      socket.emit("sendMessage", messagePayload, (createdMessage) => {
        const tempMessageEl = document.querySelector(
          `[data-message-id='${tempId}']`
        );
        if (tempMessageEl && !createdMessage.error) {
          tempMessageEl.dataset.messageId = createdMessage.id;

          // --- THIS IS THE FIX ---
          // Update the icon from 🕒 to ✓
          const statusEl = tempMessageEl.querySelector(".message-status");
          if (statusEl) {
            statusEl.textContent = "✓";
            statusEl.classList.remove("sending");
            statusEl.classList.add("sent");
          }
          // --- END OF FIX ---
        } else if (createdMessage.error) {
          if (tempMessageEl) tempMessageEl.classList.add("error");
          console.error("Server failed to send message:", createdMessage.error);
        }
      });
    }

    // Clear input
    chatInput.value = "";
    if (editingMessage) {
      editingMessage = null;
    }
  };
  sendBtn.addEventListener("click", processMessage);
  chatInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") processMessage();
  });
  chatInput.addEventListener("input", () => {
    if (!window.currentChatUser) return; // Don't send if no chat is open

    if (!isTyping) {
      // --- User just started typing ---
      isTyping = true;
      const payload = {
        chatType: currentChatType,
        chatId: window.currentChatUser.id,
        ...(currentChatType === "individual" && {
          receiverId: window.currentChatUser.id,
        }),
      };
      socket.emit("startTyping", payload);
    }

    // --- Reset the "stop" timer ---
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      // --- User is considered "stopped" ---
      isTyping = false;
      const payload = {
        chatType: currentChatType,
        chatId: window.currentChatUser.id,
        ...(currentChatType === "individual" && {
          receiverId: window.currentChatUser.id,
        }),
      };
      socket.emit("stopTyping", payload);
    }, TYPING_TIMER_LENGTH);
  });

  async function addReaction(messageId, reaction) {
    // --- 1. Optimistic UI Update ---
    const messageEl = document.querySelector(
      `.message[data-message-id='${messageId}']`
    );

    // CRITICAL CHECK: If the message element isn't on the screen, stop.
    if (!messageEl) {
      console.error(
        `Could not find message element with ID ${messageId} to add reaction.`
      );
      return;
    }

    // Find the container for all reactions on this message.
    let reactionsContainer = messageEl.querySelector(".message-reactions");
    // If it doesn't exist, create it and append it in the correct place.
    if (!reactionsContainer) {
      reactionsContainer = document.createElement("div");
      reactionsContainer.className = "message-reactions";
      // Place it right after the main content of the message bubble.
      messageEl
        .querySelector(".message-content")
        .insertAdjacentElement("afterend", reactionsContainer);
    }

    // Find the specific bubble for this emoji.
    let bubble = reactionsContainer.querySelector(
      `.reaction-bubble[data-reaction='${reaction}']`
    );
    if (bubble) {
      // If the bubble already exists, just increment its count.
      const countEl = bubble.querySelector(".reaction-count");
      countEl.textContent = parseInt(countEl.textContent) + 1;
      bubble.classList.add("user-reacted");
    } else {
      // If it's a new reaction, create a new bubble from scratch.
      bubble = document.createElement("div");
      bubble.className = "reaction-bubble user-reacted";
      bubble.dataset.reaction = reaction;
      bubble.innerHTML = `<span>${reaction}</span><span class="reaction-count">1</span>`;
      reactionsContainer.appendChild(bubble);
    }

    // --- 2. Emit the event to the server (this part is already working) ---
    const payload = {
      messageId: messageId,
      reaction: reaction,
      chatType: currentChatType,
      ...(currentChatType === "group" && {
        groupId: window.currentChatUser.id,
      }),
      ...(currentChatType === "individual" && {
        receiverId: window.currentChatUser.id,
      }),
    };
    socket.emit("addReaction", payload);
  }
  async function removeReaction(messageId, reaction) {
    // --- 1. Optimistic UI Update (This is the part we are fixing) ---
    const messageEl = document.querySelector(
      `.message[data-message-id='${messageId}']`
    );

    if (messageEl) {
      const bubble = messageEl.querySelector(
        `.reaction-bubble[data-reaction='${reaction}']`
      );
      if (bubble) {
        const countEl = bubble.querySelector(".reaction-count");
        const currentCount = parseInt(countEl.textContent);

        // If this is the last reaction of its kind, remove the whole bubble.
        if (currentCount <= 1) {
          bubble.remove();
        } else {
          // Otherwise, just decrease the count and remove the 'user-reacted' style.
          countEl.textContent = currentCount - 1;
          bubble.classList.remove("user-reacted");
        }
      }
    }

    // --- 2. Emit the event to the server (This part is already working correctly) ---
    const payload = {
      messageId: messageId,
      reaction: reaction,
      chatType: currentChatType,
      ...(currentChatType === "group" && {
        groupId: window.currentChatUser.id,
      }),
      ...(currentChatType === "individual" && {
        receiverId: window.currentChatUser.id,
      }),
    };
    socket.emit("removeReaction", payload);
  }
  // ================== POLL FOR NEW MESSAGES ==================

  // ================== FILE / IMAGE SEND (NEW & IMPROVED) ==================
  // REWRITTEN to use FormData for efficient, standard-based file uploads.
  attachFileBtn.addEventListener("click", () => chatFileInput.click());
  chatFileInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file || !window.currentChatUser) return;

    // 1. Create a FormData object
    const formData = new FormData();
    formData.append("file", file); // The key 'file' must match what your backend (multer) expects

    // 2. Determine the correct URL and payload for individual vs. group chat
    let url;
    if (currentChatType === "individual") {
      url = `${BASE_URL}/api/chat/add-file`; // Use a dedicated file upload endpoint
      formData.append("receiverId", window.currentChatUser.id);
    } else {
      url = `${BASE_URL}/api/group/message/send-file`; // Use a dedicated group file upload endpoint
      formData.append("groupId", window.currentChatUser.id);
    }

    try {
      // 3. Send the FormData with Axios. It automatically sets the correct headers.
      showToast("Uploading file...");
      const res = await axios.post(url, formData, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // 4. Handle the response, which should be the newly created message object
      handleSentOrEditedMessage(res.data);
    } catch (err) {
      console.error("Error uploading file:", err.response?.data || err.message);
      showToast("File upload failed.");
    }

    e.target.value = ""; // Reset input to allow selecting the same file again
  });

  // ================== DELETE MODAL & HANDLERS ==================
  const hideDeleteModal = () => {
    deleteModal.classList.remove("active");
    messageToDelete = null;
  };
  cancelDeleteBtn.addEventListener("click", hideDeleteModal);

  const deleteMessage = async (forEveryone) => {
    if (!messageToDelete) return;

    const messageId = parseInt(messageToDelete.dataset.messageId);

    // --- 1. Optimistic UI: Remove the message from our own screen immediately ---
    messageToDelete.remove();
    hideDeleteModal(); // Hide the confirmation popup

    // --- 2. Emit the event to the server ---
    const payload = {
      messageId: messageId,
      forEveryone: forEveryone,
      chatType: currentChatType,
      // Include IDs for server-side routing if deleting for everyone
      ...(forEveryone &&
        currentChatType === "group" && { groupId: window.currentChatUser.id }),
      ...(forEveryone &&
        currentChatType === "individual" && {
          receiverId: window.currentChatUser.id,
        }),
    };

    socket.emit("deleteMessage", payload);
  };
  chatBody.addEventListener("click", async (e) => {
    // --- 1. Handle clicking the "Add Reaction" button ---
    const addReactionBtn = e.target.closest(".add-reaction-btn");
    if (addReactionBtn) {
      const messageEl = addReactionBtn.closest(".message");
      // This opens the shared picker in "reaction mode" for the correct message
      togglePicker("reaction", messageEl.dataset.messageId);
      return; // Stop further processing
    }

    // --- 2. Handle clicking an existing reaction bubble (to add/remove your reaction) ---
    const bubble = e.target.closest(".reaction-bubble");
    if (bubble) {
      const messageEl = bubble.closest(".message");
      const messageId = messageEl.dataset.messageId;
      const reaction = bubble.dataset.reaction;

      // Check if the user already has a reaction on this bubble
      if (bubble.classList.contains("user-reacted")) {
        // If they do, remove it
        await removeReaction(messageId, reaction);
      } else {
        // If they don't, add it
        await addReaction(messageId, reaction);
      }

      // TODO: Ideally, the UI would update via Socket.IO. For now, it will update on the next poll.
      return;
    }

    // --- 3. If a click is anywhere else, hide the picker ---
    // This makes the UI feel smooth.
    const picker = e.target.closest("emoji-picker");
    if (!picker) {
      // If the click was not inside the picker itself
      sharedEmojiPicker.style.display = "none";
      currentPickerMode = null;
    }
  });
  deleteForMeBtn.addEventListener("click", () => deleteMessage(false));
  deleteForEveryoneBtn.addEventListener("click", () => deleteMessage(true));

  // ================== HELPERS (Toast, etc.) ==================
  let toastTimer;
  window.showToast = function (msg) {
    clearTimeout(toastTimer);
    toast.textContent = msg;
    toast.classList.add("show");
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
  };
});
