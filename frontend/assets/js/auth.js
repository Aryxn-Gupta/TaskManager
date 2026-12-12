import { AUTH_API, setToken } from "./api.js";

const titleEl = document.getElementById("title");
const loginBox = document.getElementById("loginBox");
const registerBox = document.getElementById("registerBox");
const switchText = document.getElementById("switchText");

function toggleForm() {
  loginBox.classList.toggle("hidden");
  registerBox.classList.toggle("hidden");

  if (titleEl.innerText === "Login") {
    titleEl.innerText = "Register";
    switchText.innerText = "Already have account? Login";
  } else {
    titleEl.innerText = "Login";
    switchText.innerText = "Don't have account? Register";
  }
}

async function register() {
  const name = document.getElementById("rname").value.trim();
  const email = document.getElementById("remail").value.trim();
  const password = document.getElementById("rpass").value;

  try {
    const res = await fetch(`${AUTH_API}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password })
    });

    const data = await res.json();
    alert(data.message || (res.ok ? "Registered" : "Registration failed"));
    if (res.ok) {
      toggleForm();
    }
  } catch {
    alert("Unable to connect to server");
  }
}

async function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const res = await fetch(`${AUTH_API}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (res.ok && data.token) {
      setToken(data.token);
      window.location = "dashboard.html";
    } else {
      alert(data.message || "Login Failed");
    }
  } catch {
    alert("Unable to connect to server");
  }
}

window.toggleForm = toggleForm;
window.register = register;
window.login = login;
