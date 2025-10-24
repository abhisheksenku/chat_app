document.addEventListener("DOMContentLoaded", () => {
  // ----- DOM ELEMENTS -----
  // Update Password Form
  const updatePasswordForm = document.getElementById("update-password-form");
  const currentPasswordInput = document.getElementById("current-password");
  const newPasswordInput = document.getElementById("new-password");
  const confirmPasswordInput = document.getElementById("confirm-password");

  // Delete Account Elements
  const deleteAccountBtn = document.getElementById("delete-account-btn");
  const deleteAccountModal = document.getElementById("delete-account-modal");
  const deleteAccountForm = document.getElementById("delete-account-form");
  const deleteConfirmPassword = document.getElementById(
    "delete-confirm-password"
  );
  const cancelAccountDeleteBtn = document.getElementById(
    "cancel-account-delete-btn"
  );

  // Shared
  const token = sessionStorage.getItem("token");
  if (!token) {
  // Redirect to login page if token doesn't exist
  window.location.href = "/login";
}
  const toast = document.getElementById("toast-notification");
  let toastTimer;

  // ----- SHARED TOAST FUNCTION -----
  function showToast(message, isError = false) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.className = "show"; // Reset classes
    if (isError) {
      toast.classList.add("error"); // You can style this class for error states
    }
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3000);
  }

  // ----- UPDATE PASSWORD LOGIC -----
  if (updatePasswordForm) {
    updatePasswordForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const currentPassword = currentPasswordInput.value;
      const newPassword = newPasswordInput.value;
      const confirmPassword = confirmPasswordInput.value;

      // Client-side validation
      if (newPassword !== confirmPassword) {
        showToast("New passwords do not match.", true);
        return;
      }

      if (newPassword.length < 6) {
        showToast("Password must be at least 6 characters.", true);
        return;
      }

      try {
        const response = await axios.post(
          `${BASE_URL}/api/user/profile/update-password/me`,
          { currentPassword, newPassword, confirmPassword },
          { headers: { Authorization: token } }
        );

        showToast(response.data.message || "Password updated successfully!");
        updatePasswordForm.reset(); // Clear the form
      } catch (error) {
        console.error("Error updating password:", error);
        const errorMessage =
          error.response?.data?.message || "Failed to update password.";
        showToast(errorMessage, true);
      }
    });
  }

  // ----- DELETE ACCOUNT LOGIC -----
  // Show the modal when the main delete button is clicked
  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener("click", () => {
      deleteAccountModal.classList.add("active");
    });
  }

  // Hide the modal on cancel
  if (cancelAccountDeleteBtn) {
    cancelAccountDeleteBtn.addEventListener("click", () => {
      deleteAccountModal.classList.remove("active");
      deleteAccountForm.reset();
    });
  }

  // Handle the final deletion confirmation
  if (deleteAccountForm) {
    deleteAccountForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const password = deleteConfirmPassword.value;

      if (!password) {
        showToast("Password is required to delete your account.", true);
        return;
      }

      try {
        const response = await axios.delete(
          `${BASE_URL}/api/user/profile/delete/me`,
          {
            headers: { Authorization: token },
            data: { password: password }, // Axios DELETE requires data to be in a 'data' property
          }
        );

        showToast(response.data.message || "Account deleted successfully.");

        // Clean up and redirect
        sessionStorage.removeItem("token");
        setTimeout(() => {
          window.location.href = "/login"; // Redirect to login page
        }, 2000); // Wait 2 seconds for user to read the message
      } catch (error) {
        console.error("Error deleting account:", error);
        const errorMessage =
          error.response?.data?.message ||
          "Failed to delete account. Please try again.";
        showToast(errorMessage, true);
        deleteConfirmPassword.value = ""; // Clear password field on error
      }
    });
  }
});
