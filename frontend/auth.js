function displayMessage(elementId, message, type) {
    const messageElement = document.getElementById(elementId);

    if (!messageElement) {
        return;
    }

    messageElement.textContent = message;
    messageElement.className = "form-message " + type;
}

window.campusGigApi = async function (url, options) {
    const requestOptions = options || {};
    const response = await fetch(url, {
        method: requestOptions.method || "GET",
        headers: requestOptions.body
            ? { "Content-Type": "application/json" }
            : undefined,
        body: requestOptions.body
            ? JSON.stringify(requestOptions.body)
            : undefined,
        credentials: "same-origin"
    });

    const contentType = response.headers.get("content-type") || "";
    const result = contentType.includes("application/json")
        ? await response.json()
        : {};

    if (!response.ok) {
        throw new Error(result.error || "The request could not be completed.");
    }

    return result;
};

function getLandingPath(role) {
    if (role === "student") {
        return "browse-gigs.html";
    }
    if (role === "employer") {
        return "manage-gigs.html";
    }
    if (role === "admin") {
        return "admin-dashboard.html";
    }

    return "index.html";
}

function togglePasswordVisibility() {
    document.querySelectorAll(".password-toggle").forEach(function (button) {
        button.addEventListener("click", function () {
            const passwordInput = document.getElementById(button.dataset.target);
            const icon = button.querySelector("i");

            if (!passwordInput || !icon) {
                return;
            }

            const isVisible = passwordInput.type === "password";
            passwordInput.type = isVisible ? "text" : "password";
            icon.classList.toggle("fa-eye", !isVisible);
            icon.classList.toggle("fa-eye-slash", isVisible);
            button.setAttribute("aria-label", isVisible ? "Hide password" : "Show password");
        });
    });
}

function setupAccountSwitching() {
    const loginCard = document.querySelector(".login-card");
    const signupCard = document.querySelector(".signup-card");
    const showSignup = document.getElementById("showSignup");
    const showLogin = document.getElementById("showLogin");

    if (showSignup && signupCard) {
        showSignup.addEventListener("click", function (event) {
            event.preventDefault();
            window.location.hash = "signup";
            signupCard.scrollIntoView({ behavior: "smooth", block: "center" });
        });
    }

    if (showLogin && loginCard) {
        showLogin.addEventListener("click", function (event) {
            event.preventDefault();
            window.location.hash = "login";
            loginCard.scrollIntoView({ behavior: "smooth", block: "center" });
        });
    }

    if (window.location.hash === "#signup" && signupCard) {
        signupCard.scrollIntoView({ block: "center" });
    }
}

function setupLoginForm() {
    const form = document.getElementById("loginForm");
    if (!form) {
        return;
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;

        try {
            const result = await window.campusGigApi("/api/auth/login", {
                method: "POST",
                body: {
                    email: document.getElementById("loginEmail").value.trim(),
                    password: document.getElementById("loginPassword").value
                }
            });

            displayMessage("loginMessage", "Login successful. Opening Campus Gig...", "success");
            window.setTimeout(function () {
                window.location.href = getLandingPath(result.user.role);
            }, 350);
        } catch (error) {
            displayMessage("loginMessage", error.message, "error");
        } finally {
            submitButton.disabled = false;
        }
    });
}

function setupSignupForm() {
    const form = document.getElementById("signupForm");
    if (!form) {
        return;
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const password = document.getElementById("signupPassword").value;
        const confirmPassword = document.getElementById("confirmPassword").value;
        if (password !== confirmPassword) {
            displayMessage("signupMessage", "Your passwords do not match.", "error");
            return;
        }

        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;

        try {
            const result = await window.campusGigApi("/api/auth/register", {
                method: "POST",
                body: {
                    username: document.getElementById("signupUsername").value.trim(),
                    email: document.getElementById("signupEmail").value.trim(),
                    role: document.getElementById("accountType").value,
                    password: password
                }
            });

            displayMessage("signupMessage", "Account created. Opening Campus Gig...", "success");
            window.setTimeout(function () {
                window.location.href = getLandingPath(result.user.role);
            }, 350);
        } catch (error) {
            displayMessage("signupMessage", error.message, "error");
        } finally {
            submitButton.disabled = false;
        }
    });
}

function setupOptionalAuthActions() {
    document.querySelectorAll(".google-button").forEach(function (button) {
        button.addEventListener("click", function () {
            const messageId = button.closest("#loginForm")
                ? "loginMessage"
                : "signupMessage";
            displayMessage(messageId, "Google sign-in is not configured.", "info");
        });
    });

    const forgotPassword = document.getElementById("forgotPassword");
    if (forgotPassword) {
        forgotPassword.addEventListener("click", function (event) {
            event.preventDefault();
            displayMessage("loginMessage", "Password reset is not configured.", "info");
        });
    }
}

function setupAccountNavigation(user) {
    const navButtons = document.querySelector(".nav-buttons");
    if (!navButtons || !user) {
        return;
    }

    navButtons.replaceChildren();

    const welcome = document.createElement("span");
    welcome.className = "btn-login";
    welcome.textContent = "Hi, " + user.username;

    const logout = document.createElement("button");
    logout.className = "btn-login";
    logout.type = "button";
    logout.textContent = "Log out";
    logout.addEventListener("click", async function () {
        logout.disabled = true;
        try {
            await window.campusGigApi("/api/auth/logout", { method: "POST" });
            window.location.href = "index.html";
        } catch (error) {
            logout.disabled = false;
            window.alert(error.message);
        }
    });

    navButtons.append(welcome, logout);
}

async function initializeAuthentication() {
    togglePasswordVisibility();
    setupAccountSwitching();
    setupLoginForm();
    setupSignupForm();
    setupOptionalAuthActions();

    let user = null;
    try {
        const result = await window.campusGigApi("/api/session");
        user = result.user;
    } catch (error) {
        console.error("Could not check the Campus Gig sign-in session.", error);
    }

    setupAccountNavigation(user);

    const roleByPage = {
        "employer-dashboard.html": "employer",
        "post-gig.html": "employer",
        "manage-gigs.html": "employer",
        "employer-applications.html": "employer",
        "student-dashboard.html": "student",
        "my-applications.html": "student",
        "student-profile.html": "student",
        "admin-dashboard.html": "admin",
        "manage-all-gigs.html": "admin",
        "manage-users.html": "admin",
        "system-activities.html": "admin"
    };
    const page = window.location.pathname.split("/").pop();
    const requiredRole = roleByPage[page];

    if (requiredRole && (!user || user.role !== requiredRole)) {
        window.location.href = "login.html";
    }
}

initializeAuthentication();
