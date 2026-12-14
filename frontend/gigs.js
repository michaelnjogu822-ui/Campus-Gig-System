function setPageMessage(element, message, type) {
    if (!element) {
        return;
    }

    element.textContent = message;
    element.className = "form-message " + (type || "info");
}

function setNotice(message) {
    const notice = document.querySelector(".demo-notice");
    if (notice) {
        notice.textContent = message;
    }
}

function formatGigPay(pay) {
    return "KSh " + Number(pay).toLocaleString(undefined, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
}

function formatGigDate(dateValue) {
    return new Date(dateValue).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function normalizeStudyYear(year) {
    const numericYear = Number(year);
    if (!Number.isFinite(numericYear)) {
        return "";
    }
    return numericYear >= 2000 ? String(numericYear - 2000) : String(numericYear);
}

function addCell(row, value) {
    const cell = document.createElement("td");
    cell.textContent = value === null || value === undefined || value === ""
        ? "—"
        : String(value);
    row.appendChild(cell);
    return cell;
}

async function setupGigForm() {
    const form = document.getElementById("gigForm");
    if (!form) {
        return;
    }

    const categorySelect = document.getElementById("category");
    const message = form.querySelector(".form-message");
    const gigId = new URLSearchParams(window.location.search).get("id");
    const heading = document.querySelector(".page-heading h1");
    const submitButton = form.querySelector('button[type="submit"]');

    try {
        const result = await window.campusGigApi("/api/categories");
        result.categories.forEach(function (category) {
            const option = document.createElement("option");
            option.value = category.category_id;
            option.textContent = category.category_name;
            categorySelect.appendChild(option);
        });

        if (gigId) {
            const gigResult = await window.campusGigApi("/api/gigs/" + encodeURIComponent(gigId));
            const gig = gigResult.gig;
            document.getElementById("gigTitle").value = gig.title;
            document.getElementById("description").value = gig.description;
            document.getElementById("location").value = gig.location || "";
            document.getElementById("pay").value = gig.pay;
            categorySelect.value = gig.category_id;
            heading.textContent = "Edit gig";
            submitButton.textContent = "Save changes";
            setNotice("Update the gig details and save your changes.");
        }
    } catch (error) {
        setPageMessage(message, error.message, "error");
        submitButton.disabled = true;
        return;
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        submitButton.disabled = true;

        const payload = {
            title: document.getElementById("gigTitle").value,
            category_id: categorySelect.value,
            pay: document.getElementById("pay").value,
            location: document.getElementById("location").value,
            description: document.getElementById("description").value
        };

        try {
            if (gigId) {
                await window.campusGigApi("/api/gigs/" + encodeURIComponent(gigId), {
                    method: "PUT",
                    body: payload
                });
            } else {
                await window.campusGigApi("/api/gigs", {
                    method: "POST",
                    body: payload
                });
            }

            setPageMessage(message, gigId ? "Gig updated." : "Gig posted.", "success");
            window.setTimeout(function () {
                window.location.href = "manage-gigs.html";
            }, 350);
        } catch (error) {
            setPageMessage(message, error.message, "error");
        } finally {
            submitButton.disabled = false;
        }
    });
}

async function setupGigManager() {
    const rows = document.getElementById("employerGigRows");
    if (!rows) {
        return;
    }

    try {
        const result = await window.campusGigApi("/api/gigs?mine=true");
        rows.replaceChildren();

        if (result.gigs.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 7;
            cell.textContent = "You have not posted any gigs yet.";
            row.appendChild(cell);
            rows.appendChild(row);
            return;
        }

        result.gigs.forEach(function (gig) {
            const row = document.createElement("tr");
            row.dataset.filterItem = "";
            addCell(row, gig.title);
            addCell(row, gig.category_name);
            addCell(row, gig.location);
            addCell(row, formatGigPay(gig.pay));
            addCell(row, formatGigDate(gig.posted_at));

            const applicationsCell = document.createElement("td");
            const applicationsLink = document.createElement("a");
            applicationsLink.href = "employer-applications.html";
            applicationsLink.textContent = gig.application_count + " applicants";
            applicationsCell.appendChild(applicationsLink);
            row.appendChild(applicationsCell);

            const actionsCell = document.createElement("td");
            const editLink = document.createElement("a");
            editLink.className = "button button-secondary";
            editLink.href = "post-gig.html?id=" + encodeURIComponent(gig.gig_id);
            editLink.textContent = "Edit";

            const deleteButton = document.createElement("button");
            deleteButton.className = "button button-secondary";
            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", async function () {
                if (!window.confirm("Delete \"" + gig.title + "\"? Its applications will also be deleted.")) {
                    return;
                }

                deleteButton.disabled = true;
                try {
                    await window.campusGigApi(
                        "/api/gigs/" + encodeURIComponent(gig.gig_id),
                        { method: "DELETE" }
                    );
                    row.remove();
                    if (rows.children.length === 0) {
                        setupGigManager();
                    }
                } catch (error) {
                    deleteButton.disabled = false;
                    window.alert(error.message);
                }
            });

            actionsCell.append(editLink, deleteButton);
            row.appendChild(actionsCell);
            rows.appendChild(row);
        });
    } catch (error) {
        setNotice(error.message);
    }
}

async function setupGigBrowse() {
    const list = document.getElementById("gigList");
    if (!list) {
        return;
    }

    try {
        const result = await window.campusGigApi("/api/gigs");
        list.replaceChildren();

        if (result.gigs.length === 0) {
            setNotice("No gigs have been posted yet. Please check back soon.");
            return;
        }

        result.gigs.forEach(function (gig) {
            const card = document.createElement("article");
            card.className = "gig-card";
            card.dataset.filterItem = "";

            const heading = document.createElement("div");
            heading.className = "gig-heading";
            const titleGroup = document.createElement("div");
            const category = document.createElement("p");
            category.className = "gig-category";
            category.textContent = gig.category_name;
            const title = document.createElement("h2");
            title.textContent = gig.title;
            titleGroup.append(category, title);

            const pay = document.createElement("p");
            pay.className = "gig-pay";
            pay.append(document.createTextNode(formatGigPay(gig.pay)));
            const payUnit = document.createElement("span");
            payUnit.textContent = " / gig";
            pay.appendChild(payUnit);
            heading.append(titleGroup, pay);

            const description = document.createElement("p");
            description.className = "gig-description";
            description.textContent = gig.description;
            const location = document.createElement("p");
            location.className = "gig-location";
            location.textContent = gig.location || "Location not specified";

            const actions = document.createElement("div");
            actions.className = "form-actions";
            const details = document.createElement("a");
            details.className = "button button-primary";
            details.href = "gig-details.html?id=" + encodeURIComponent(gig.gig_id);
            details.textContent = "View gig";
            actions.appendChild(details);

            card.append(heading, description, location, actions);
            list.appendChild(card);
        });

        setNotice("Browse opportunities posted by Campus Gig employers.");
    } catch (error) {
        setNotice(error.message);
    }
}

async function setupGigDetails() {
    const title = document.getElementById("gigTitle");
    if (!title) {
        return;
    }

    const gigId = new URLSearchParams(window.location.search).get("id");
    const form = document.getElementById("applicationForm");
    const message = form ? form.querySelector(".form-message") : null;

    if (!gigId) {
        setNotice("No gig was selected. Return to Browse gigs to choose an opportunity.");
        if (form) {
            form.hidden = true;
        }
        return;
    }

    try {
        const result = await window.campusGigApi("/api/gigs/" + encodeURIComponent(gigId));
        const gig = result.gig;
        title.textContent = gig.title;
        document.getElementById("gigCategory").textContent = gig.category_name;
        document.getElementById("gigCategoryDetail").textContent = gig.category_name;
        document.getElementById("gigLocation").textContent = gig.location || "Location not specified";
        document.getElementById("gigPay").textContent = formatGigPay(gig.pay) + " per gig";
        document.getElementById("gigDescription").textContent = gig.description;
        const employerName = document.getElementById("gigEmployer");
        if (employerName) {
            employerName.textContent = gig.employer_name;
        }
        setNotice("Gig details are loaded from the Campus Gig database.");
    } catch (error) {
        setNotice(error.message);
        if (form) {
            form.hidden = true;
        }
        return;
    }

    if (form) {
        form.addEventListener("submit", async function (event) {
            event.preventDefault();
            const button = form.querySelector('button[type="submit"]');
            button.disabled = true;
            try {
                await window.campusGigApi(
                    "/api/gigs/" + encodeURIComponent(gigId) + "/applications",
                    {
                        method: "POST",
                        body: { message: document.getElementById("applicationMessage").value }
                    }
                );
                setPageMessage(message, "Application submitted.", "success");
                form.reset();
            } catch (error) {
                setPageMessage(message, error.message, "error");
            } finally {
                button.disabled = false;
            }
        });
    }
}

async function setupApplicationLists() {
    const myApplications = document.getElementById("applicationRows");
    if (myApplications) {
        try {
            const result = await window.campusGigApi("/api/applications/mine");
            myApplications.replaceChildren();
            result.applications.forEach(function (application) {
                const row = document.createElement("tr");
                row.dataset.filterItem = "";
                addCell(row, application.title);
                addCell(row, formatGigDate(application.applied_at));
                addCell(row, formatGigPay(application.pay));
                const status = document.createElement("span");
                status.className = "status status-" + application.status;
                status.textContent = application.status;
                const statusCell = document.createElement("td");
                statusCell.appendChild(status);
                row.appendChild(statusCell);
                myApplications.appendChild(row);
            });
            if (result.applications.length === 0) {
                setNotice("You have not applied to any gigs yet.");
            } else {
                setNotice("Your applications are loaded from Campus Gig.");
            }
        } catch (error) {
            setNotice(error.message);
        }
    }

    const employerApplications = document.getElementById("employerApplicationRows");
    if (employerApplications) {
        try {
            const result = await window.campusGigApi("/api/applications/employer");
            employerApplications.replaceChildren();
            result.applications.forEach(function (application) {
                const row = document.createElement("tr");
                row.dataset.filterItem = "";
                addCell(row, application.student_name);
                addCell(row, application.major || "Not provided");
                addCell(row, application.title);
                addCell(row, formatGigDate(application.applied_at));
                const statusCell = document.createElement("td");
                const status = document.createElement("select");
                ["pending", "accepted", "rejected"].forEach(function (value) {
                    const option = document.createElement("option");
                    option.value = value;
                    option.textContent = value.charAt(0).toUpperCase() + value.slice(1);
                    status.appendChild(option);
                });
                status.value = application.status;
                status.addEventListener("change", async function () {
                    status.disabled = true;
                    try {
                        await window.campusGigApi(
                            "/api/applications/" + encodeURIComponent(application.application_id) + "/status",
                            { method: "PUT", body: { status: status.value } }
                        );
                        application.status = status.value;
                    } catch (error) {
                        status.value = application.status;
                        window.alert(error.message);
                    } finally {
                        status.disabled = false;
                    }
                });
                statusCell.appendChild(status);
                row.appendChild(statusCell);
                employerApplications.appendChild(row);
            });
            if (result.applications.length === 0) {
                setNotice("There are no applications for your gigs yet.");
            } else {
                setNotice("Applications for your gigs are loaded from Campus Gig.");
            }
        } catch (error) {
            setNotice(error.message);
        }
    }
}

setupGigForm();
setupGigManager();
setupGigBrowse();
setupGigDetails();
setupApplicationLists();

async function setupProfileForm() {
    const form = document.getElementById("profileForm");
    if (!form) {
        return;
    }

    const message = form.querySelector(".form-message");
    try {
        const result = await window.campusGigApi("/api/profile");
        const profile = result.profile;
        if (profile) {
            document.getElementById("fullName").value = profile.full_name || "";
            document.getElementById("email").value = profile.email || "";
            document.getElementById("phone").value = profile.phone || "";
            document.getElementById("course").value = profile.major || "";
            document.getElementById("studyYear").value = normalizeStudyYear(profile.year_of_study);
            document.getElementById("resume").value = profile.resume_link || "";
        }
    } catch (error) {
        setPageMessage(message, error.message, "error");
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true;
        try {
            await window.campusGigApi("/api/profile", {
                method: "PUT",
                body: {
                    full_name: document.getElementById("fullName").value,
                    email: document.getElementById("email").value,
                    phone: document.getElementById("phone").value,
                    major: document.getElementById("course").value,
                    year_of_study: document.getElementById("studyYear").value,
                    resume_link: document.getElementById("resume").value
                }
            });
            setPageMessage(message, "Profile updated.", "success");
        } catch (error) {
            setPageMessage(message, error.message, "error");
        } finally {
            button.disabled = false;
        }
    });
}

async function setupStudentDashboard() {
    const dashboard = document.getElementById("dashboard");
    if (!dashboard) {
        return;
    }
    try {
        const result = await window.campusGigApi("/api/dashboard/student");
        const values = dashboard.querySelectorAll(".summary-value");
        if (values[0]) values[0].textContent = result.counts.total;
        if (values[1]) values[1].textContent = result.counts.pending;
        if (values[2]) values[2].textContent = result.profile ? "Complete" : "Needs updating";

        const welcome = document.getElementById("welcome-heading");
        if (welcome) {
            welcome.textContent = "Welcome back, " +
                (result.profile && result.profile.full_name
                    ? result.profile.full_name.split(" ")[0]
                    : "Student");
        }

        const gigList = dashboard.querySelector(".gig-list");
        if (gigList) {
            gigList.replaceChildren();
            result.gigs.forEach(function (gig) {
                const card = document.createElement("article");
                card.className = "gig-card";
                card.innerHTML =
                    "<div class=\"gig-heading\"><div><p class=\"gig-category\"></p><h3></h3></div>" +
                    "<p class=\"gig-pay\"></p></div><p class=\"gig-description\"></p>" +
                    "<p class=\"gig-location\"></p>";
                card.querySelector(".gig-category").textContent = gig.category_name;
                card.querySelector("h3").textContent = gig.title;
                card.querySelector(".gig-pay").textContent = formatGigPay(gig.pay);
                card.querySelector(".gig-description").textContent = gig.description;
                card.querySelector(".gig-location").textContent = gig.location || "Location not specified";
                gigList.appendChild(card);
            });
        }

        const applicationRows = dashboard.querySelector("tbody");
        if (applicationRows) {
            applicationRows.replaceChildren();
            result.applications.forEach(function (application) {
                const row = document.createElement("tr");
                addCell(row, application.title);
                addCell(row, formatGigDate(application.applied_at));
                const statusCell = document.createElement("td");
                const status = document.createElement("span");
                status.className = "status status-" + application.status;
                status.textContent = application.status;
                statusCell.appendChild(status);
                row.appendChild(statusCell);
                applicationRows.appendChild(row);
            });
            if (result.applications.length === 0) {
                const row = document.createElement("tr");
                const cell = document.createElement("td");
                cell.colSpan = 3;
                cell.textContent = "You have not applied to any gigs yet.";
                row.appendChild(cell);
                applicationRows.appendChild(row);
            }
        }

        const profileCard = dashboard.querySelector(".profile-card");
        if (profileCard && result.profile) {
            profileCard.children[0].querySelector("p:last-child").textContent = result.profile.full_name || "Not provided";
            profileCard.children[1].querySelector("p:last-child").textContent = result.profile.major || "Not provided";
            profileCard.children[2].querySelector("p:last-child").textContent =
                result.profile.year_of_study
                    ? "Year " + normalizeStudyYear(result.profile.year_of_study)
                    : "Not provided";
        }
    } catch (error) {
        setNotice(error.message);
    }
}

async function setupEmployerDashboard() {
    const dashboard = document.querySelector(".main-content");
    if (!dashboard || !document.querySelector(".nav-link[href='employer-dashboard.html'].active")) {
        return;
    }
    try {
        const result = await window.campusGigApi("/api/dashboard/employer");
        const values = dashboard.querySelectorAll(".summary-value");
        if (values[0]) values[0].textContent = result.counts.gigs;
        if (values[1]) values[1].textContent = result.counts.applications;
        if (values[2]) values[2].textContent = result.counts.pending;

        const welcome = dashboard.querySelector(".welcome-section h1");
        if (welcome) welcome.textContent = "Welcome, " + (window.localStorage.getItem("campusGigWelcomeName") || "Employer");

        const gigList = dashboard.querySelector(".gig-list");
        if (gigList) {
            gigList.replaceChildren();
            result.gigs.forEach(function (gig) {
                const card = document.createElement("article");
                card.className = "gig-card";
                card.innerHTML =
                    "<div class=\"gig-heading\"><div><p class=\"gig-category\"></p><h3></h3></div>" +
                    "<p class=\"gig-pay\"></p></div><p class=\"gig-description\"></p><p class=\"gig-location\"></p>";
                card.querySelector(".gig-category").textContent = gig.category_name;
                card.querySelector("h3").textContent = gig.title;
                card.querySelector(".gig-pay").textContent = formatGigPay(gig.pay);
                card.querySelector(".gig-description").textContent = gig.description;
                card.querySelector(".gig-location").textContent = (gig.location || "Location not specified") +
                    " · " + formatGigDate(gig.posted_at);
                gigList.appendChild(card);
            });
        }
    } catch (error) {
        setNotice(error.message);
    }
}

async function setupAdminDashboard() {
    const dashboard = document.querySelector(".main-content");
    if (!dashboard || !document.querySelector(".nav-link[href='admin-dashboard.html'].active")) {
        return;
    }
    try {
        const result = await window.campusGigApi("/api/admin/stats");
        const values = dashboard.querySelectorAll(".summary-value");
        if (values[0]) values[0].textContent = result.counts.users;
        if (values[1]) values[1].textContent = result.counts.gigs;
        if (values[2]) values[2].textContent = result.counts.applications;

        const activityResult = await window.campusGigApi("/api/admin/activity");
        const activityList = dashboard.querySelector(".activity-list");
        if (activityList) {
            activityList.replaceChildren();
            activityResult.activity.slice(0, 5).forEach(function (item) {
                const article = document.createElement("article");
                article.className = "activity-item";
                const description = document.createElement("p");
                const strong = document.createElement("strong");
                strong.textContent = item.type + ": ";
                description.append(strong, document.createTextNode(item.description));
                const time = document.createElement("time");
                time.dateTime = item.occurred_at;
                time.textContent = new Date(item.occurred_at).toLocaleString();
                article.append(description, time);
                activityList.appendChild(article);
            });
        }
    } catch (error) {
        setNotice(error.message);
    }
}

async function setupAdminUsers() {
    const rows = document.getElementById("userRows");
    if (!rows) return;
    try {
        const result = await window.campusGigApi("/api/admin/users");
        rows.replaceChildren();
        result.users.forEach(function (user) {
            const row = document.createElement("tr");
            row.dataset.filterItem = "";
            addCell(row, user.username);
            addCell(row, user.email);
            addCell(row, user.phone || "Not provided");
            addCell(row, user.role);
            addCell(row, formatGigDate(user.created_at));
            rows.appendChild(row);
        });
    } catch (error) {
        setNotice(error.message);
    }
}

async function setupAdminGigs() {
    const rows = document.getElementById("adminGigRows");
    if (!rows) return;
    try {
        const result = await window.campusGigApi("/api/admin/gigs");
        rows.replaceChildren();
        result.gigs.forEach(function (gig) {
            const row = document.createElement("tr");
            row.dataset.filterItem = "";
            addCell(row, gig.title);
            addCell(row, gig.category_name);
            addCell(row, gig.employer_name);
            addCell(row, gig.location || "Not specified");
            addCell(row, formatGigPay(gig.pay));
            addCell(row, formatGigDate(gig.posted_at));
            rows.appendChild(row);
        });
    } catch (error) {
        setNotice(error.message);
    }
}

async function setupSystemActivities() {
    const list = document.querySelector(".activity-list");
    if (!list) return;
    try {
        const result = await window.campusGigApi("/api/admin/activity");
        list.replaceChildren();
        result.activity.forEach(function (item) {
            const article = document.createElement("article");
            article.className = "activity-item";
            const description = document.createElement("p");
            const strong = document.createElement("strong");
            strong.textContent = item.type + ": ";
            description.append(strong, document.createTextNode(item.description));
            const time = document.createElement("time");
            time.dateTime = item.occurred_at;
            time.textContent = new Date(item.occurred_at).toLocaleString();
            article.append(description, time);
            list.appendChild(article);
        });
    } catch (error) {
        setNotice(error.message);
    }
}

setupProfileForm();
setupStudentDashboard();
setupEmployerDashboard();
setupAdminDashboard();
setupAdminUsers();
setupAdminGigs();
setupSystemActivities();
