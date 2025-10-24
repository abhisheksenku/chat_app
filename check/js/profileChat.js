document.addEventListener("DOMContentLoaded", async () => {
  // ----------------------- DOM ELEMENTS -----------------------
  const profileForm = document.querySelector(".profile-form");
  const profileModal = document.getElementById("profile-modal");
  const closeProfileModal = document.getElementById("close-profile-modal");

  // Modal display
  const displayName = document.getElementById("profile-modal-name");
  const displayAbout = document.getElementById("profile-modal-about");
  const displayEmail = document.getElementById("profile-modal-email");

  // Editable form & profile images
  const sidebarPic = document.getElementById("sidebar-profile-pic");
  const profileEditPic = document.getElementById("profile-edit-pic");
  const profileModalPic = document.getElementById("profile-modal-pic");
  const profileNameInput = document.getElementById("profile-name");
  const profileAboutInput = document.getElementById("profile-about");

  // Get auth token
  const token = sessionStorage.getItem("token");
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

  // ----------------------- HELPER FUNCTION -----------------------
  const updateProfilePics = (name) => {
    const initial = name ? name[0].toUpperCase() : "A";
    const newSrc = `https://placehold.co/120x120/695cfe/ffffff?text=${initial}`;
    if (sidebarPic) sidebarPic.src = newSrc;
    if (profileEditPic) profileEditPic.src = newSrc;
    if (profileModalPic) profileModalPic.src = newSrc;
  };

  // ----------------------- FETCH USER DATA -----------------------
  if (token) {
    try {
      const response = await axios.get(`${BASE_URL}/api/user/profile/me`, {
        headers: { Authorization: token },
      });
      const userData = response.data.userData;

      // Update modal
      displayName.textContent = userData.name || "No Name";
      displayAbout.textContent = userData.about || "No About Info";
      displayEmail.textContent = userData.email || "No Email";

      // Update editable form
      if (profileNameInput) profileNameInput.value = userData.name || "";
      if (profileAboutInput) profileAboutInput.value = userData.about || "";

      // Update profile pics based on current name
      updateProfilePics(userData.name);
    } catch (error) {
      console.error("Unable to fetch user info:", error);
      showToast("Unable to fetch profile info");
    }
  }

  // ----------------------- UPDATE PROFILE -----------------------
  if (profileForm) {
    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const updatedData = {
        name: profileNameInput.value.trim(),
        about: profileAboutInput.value.trim(),
      };

      try {
        const response = await axios.put(
          `${BASE_URL}/api/user/profile/update/me`,
          updatedData,
          { headers: { Authorization: token } }
        );

        const updatedUser = response.data.user;

        // Update modal and form
        displayName.textContent = updatedUser.name;
        displayAbout.textContent = updatedUser.about;
        profileNameInput.value = updatedUser.name;
        profileAboutInput.value = updatedUser.about;

        // Update profile pics after save
        updateProfilePics(updatedUser.name);

        showToast("Profile updated successfully!");

        // // Close modal
        // profileModal.classList.remove("active");
        // /// Focus chat input
        // const chatInput = document.getElementById("message-input");
        // if (chatInput) {
        //   chatInput.focus();
        // }
      } catch (error) {
        console.error("Error updating profile:", error);
        showToast("Failed to update profile.");
      }
    });
  }

  // ----------------------- LIVE PROFILE PIC UPDATE -----------------------
  if (profileNameInput) {
    profileNameInput.addEventListener("input", () => {
      updateProfilePics(profileNameInput.value.trim());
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
