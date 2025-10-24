document.addEventListener("DOMContentLoaded", () => {
  // --- JavaScript for Interactivity ---

  // 1. Hamburger Menu Toggle
  const hamburger = document.getElementById("hamburger");
  const navLinks = document.getElementById("nav-links");

  hamburger.addEventListener("click", () => {
    navLinks.classList.toggle("active");
  });
  const loginBtn = document.querySelector(".login");
  const signupBtns = document.querySelectorAll(".signup");
  loginBtn.addEventListener('click',()=>{
    // window.location.href = "login";
    window.open("/login", "_blank");
  })
  signupBtns.forEach(btn=>{
    btn.addEventListener('click',()=>{
        window.open("/signup","_blank");
    });
  });

  // 2. Dark Mode Toggle
  const darkModeToggle = document.getElementById("dark-mode-toggle");

  // Check for saved dark mode preference
  if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark-mode");
    darkModeToggle.classList.replace("fa-moon", "fa-sun");
  }

  darkModeToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");

    // Save preference to localStorage
    if (document.body.classList.contains("dark-mode")) {
      localStorage.setItem("theme", "dark");
      darkModeToggle.classList.replace("fa-moon", "fa-sun");
    } else {
      localStorage.setItem("theme", "light");
      darkModeToggle.classList.replace("fa-sun", "fa-moon");
    }
  });
});
