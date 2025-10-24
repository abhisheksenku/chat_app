document.addEventListener("DOMContentLoaded", async () => {
  // =================================================================
  // --- ELEMENT SELECTORS ---
  // =================================================================

  // --- 1. Elements for UI Interaction & Control ---
  const profileModal = document.getElementById("profile-modal");
  const closeProfileModal = document.getElementById("close-profile-modal");

  // --- 2. Elements for the Profile Quick-View Modal (Displaying Data) ---
  const sideBarProfilePic = document.getElementById("sidebar-profile-pic");
  const profileModalPic = document.getElementById("profile-modal-pic");
  const profileModalName = document.getElementById("profile-modal-name");
  const profileModalEmail = document.getElementById("profile-modal-email");
  const profileModalAbout = document.getElementById("profile-modal-about");

  // --- 3. Elements for the Profile Editing Panel (Updating Data) ---
  const profileEditPic = document.getElementById("profile-edit-pic");
  const profileName = document.getElementById("profile-name");
  const profileEmail = document.getElementById("profile-email");
  const profileAbout = document.getElementById("profile-about");
  const profileForm = document.querySelector(".profile-form");
  const saveProfileButton = document.querySelector(
    "#profile-settings-content .save-btn"
  );

  // Get auth token
  const token = sessionStorage.getItem("token");
  if (!token) {
    window.location.href = "/login";
  }
  // ----------------------- TOAST FUNCTION -----------------------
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
  // ----------------------- TO UPDATE ICON FUNCTION -----------------------
  const updateProfilePics = (name) => {
    const initial = name ? name[0].toUpperCase() : "A";
    const newSrc = `https://placehold.co/120x120/695cfe/ffffff?text=${initial}`;
    if (sidebarPic) sidebarPic.src = newSrc;
    if (profileEditPic) profileEditPic.src = newSrc;
    if (profileModalPic) profileModalPic.src = newSrc;
  };
  // =================================================================
  // --- LOGIC FOR FETCHING & UPDATING PROFILE ---
  // =================================================================
  try {
    // API call to get profile data will go here.
    // Event listener for the form submission will go here.
    // Event listeners for opening and closing the modal will go here.
    const response = await axios.get(`${BASE_URL}/api/user/profile/me`, {
      headers: { Authorization: token },
    });
    const userData = response.data.userData;
    // Update modal
    profileModalName.textContent = userData.name || "No Name";
    profileModalAbout.textContent = userData.about || "No About Info";
    profileModalEmail.textContent = userData.email || "No Email";
    // Update editable form
    if (profileName) profileName.value = userData.name || "";
    if (profileAbout) profileAbout.value = userData.about || "";
    // Update profile pics based on current name
    updateProfilePics(userData.name);
  } catch (error) {
    // Error handling will go here.
    console.error("An error occurred:", error);
  } // ----------------------- UPDATE PROFILE -----------------------
  if (profileForm) {
    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const updatedData = {
        name: profileName.value.trim(),
        about: profileAbout.value.trim(),
      };

      try {
        const response = await axios.put(
          `${BASE_URL}/api/user/profile/update/me`,
          updatedData,
          { headers: { Authorization: token } }
        );

        const updatedUser = response.data.user;

        // Update modal and form
        profileModalName.textContent = updatedUser.name;
        profileModalAbout.textContent = updatedUser.about;

        // Update profile pics after save
        updateProfilePics(updatedUser.name);

        showToast("Profile updated successfully!");
      } catch (error) {
        console.error("Error updating profile:", error);
        showToast("Failed to update profile.");
      }
    });
  }
  // ----------------------- LIVE PROFILE PIC UPDATE -----------------------
  if (profileName) {
    profileName.addEventListener("input", () => {
      updateProfilePics(profileName.value.trim());
    });
  }

  // ----------------------- MODAL LOGIC -----------------------
  closeProfileModal.addEventListener("click", () => {
    profileModal.classList.remove("active");
  });

  profileModal.addEventListener("click", (e) => {
    if (e.target.id === "profile-modal") {
      profileModal.classList.remove("active");
    }
  });
});
