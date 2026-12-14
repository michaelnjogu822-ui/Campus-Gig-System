/* CAMPUS GIG SYSTEM
   Main JavaScript File*/


/* 1. MOBILE NAVIGATION */

// Get the navigation menu and toggle button
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

// Check whether the elements exist before adding events
if (menuToggle && navLinks) {

    // Open or close the mobile navigation menu
    menuToggle.addEventListener("click", function () {

        navLinks.classList.toggle("show");

        // Change the menu icon depending on its state
        const menuIcon = menuToggle.querySelector("i");

        if (navLinks.classList.contains("show")) {
            menuIcon.classList.remove("fa-bars");
            menuIcon.classList.add("fa-xmark");
        } else {
            menuIcon.classList.remove("fa-xmark");
            menuIcon.classList.add("fa-bars");
        }

    });


    // Close the menu when a navigation link is clicked
    const navigationItems = navLinks.querySelectorAll("a");

    navigationItems.forEach(function (link) {

        link.addEventListener("click", function () {

            navLinks.classList.remove("show");

            const menuIcon = menuToggle.querySelector("i");

            menuIcon.classList.remove("fa-xmark");
            menuIcon.classList.add("fa-bars");

        });

    });

}


/* 2. ACTIVE NAVIGATION LINKS */

// Highlight the navigation link for the current section

const sections = document.querySelectorAll("section[id]");
const navigationLinks = document.querySelectorAll(".nav-links a");

window.addEventListener("scroll", function () {

    let currentSection = "";

    sections.forEach(function (section) {

        const sectionTop = section.offsetTop;
        const sectionHeight = section.offsetHeight;

        if (window.scrollY >= sectionTop - 150) {
            currentSection = section.getAttribute("id");
        }

    });

    navigationLinks.forEach(function (link) {

        link.classList.remove("active");

        if (link.getAttribute("href") === "#" + currentSection) {
            link.classList.add("active");
        }

    });

});


/* 3. SMOOTH SCROLLING */

// Smoothly scroll to sections when internal links are clicked

const internalLinks = document.querySelectorAll('a[href^="#"]');

internalLinks.forEach(function (link) {

    link.addEventListener("click", function (event) {

        const targetId = link.getAttribute("href");

        // Ignore empty or placeholder links
        if (targetId === "#") {
            return;
        }

        const targetSection = document.querySelector(targetId);

        if (targetSection) {

            event.preventDefault();

            targetSection.scrollIntoView({
                behavior: "smooth"
            });

        }

    });

});


/* 4. FOOTER COPYRIGHT YEAR */

// Automatically display the current year in the footer

const copyrightText = document.querySelector(".footer-bottom p");

if (copyrightText) {

    copyrightText.innerHTML =
        "&copy; " + new Date().getFullYear() +
        " Campus Gig. All rights reserved.";

}


/* 5. BUTTON INTERACTION */

// Track clicks on the signup links.

const registrationButtons = document.querySelectorAll(
    'a[href="login.html#signup"]'
);

registrationButtons.forEach(function (button) {

    button.addEventListener("click", function () {

        console.log("User selected the registration option.");

    });

});


/* 6. PAGE INITIALIZATION */

document.addEventListener("DOMContentLoaded", function () {
    console.log("Campus Gig page initialized.");
});
