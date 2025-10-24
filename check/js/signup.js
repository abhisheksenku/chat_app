document.addEventListener("DOMContentLoaded", () => {
  const signUpForm = document.getElementById("signupForm");

  signUpForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(signUpForm);

    const formValues = Object.fromEntries(formData.entries());

    console.log("Form values:", formValues);

    try {
      const response = await axios.post(`${BASE_URL}/api/auth/signup`, formValues);

      console.log("User added:", response.data);

      alert("User registered successfully!");

      signUpForm.reset();

      window.location.href = "/login";
    } catch (error) {
      console.error("Error during signup:", error);

      if (error.response?.status === 400) {
        alert(error.response.data.error)
      } else {
        alert("Something went wrong. Please try again.");
      }
    }
  });
});
