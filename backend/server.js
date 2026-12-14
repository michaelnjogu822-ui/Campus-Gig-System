const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local") });

const bcrypt = require("bcryptjs");
const express = require("express");
const { Pool } = require("pg");
const crypto = require("crypto");

const requiredEnvironment = process.env.DATABASE_URL
    ? ["SESSION_SECRET"]
    : ["DB_USER", "DB_NAME", "SESSION_SECRET"];
const missingEnvironment = requiredEnvironment.filter(function (name) {
    return !process.env[name];
});

if (missingEnvironment.length > 0) {
    throw new Error("Missing required .env settings: " + missingEnvironment.join(", "));
}

const pool = process.env.DATABASE_URL
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        max: 5
    })
    : new Pool({
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME,
        ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : false,
        max: 5
    });

const originalPoolQuery = pool.query.bind(pool);
pool.execute = async function (sql, parameters) {
    let index = 0;
    const postgresSql = sql.replace(/\?/g, function () {
        index += 1;
        return "$" + index;
    });
    const result = await originalPoolQuery(postgresSql, parameters || []);
    const insertId = result.rows[0] && (
        result.rows[0].user_id
        || result.rows[0].gig_id
        || result.rows[0].application_id
        || result.rows[0].profile_id
        || result.rows[0].review_id
        || result.rows[0].contract_id
    );
    return [result.rows, {
        affectedRows: result.rowCount,
        insertId: insertId
    }];
};

const app = express();

app.use(express.json({ limit: "20kb" }));
app.use(function (req, res, next) {
    req.body = req.body || {};
    next();
});
function setSessionCookie(req, res) {
    if (!req.session.user) {
        res.setHeader("Set-Cookie", "campusgig.sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
        return;
    }

    const payload = Buffer.from(JSON.stringify({
        user: req.session.user,
        expires: Date.now() + 24 * 60 * 60 * 1000
    }), "utf8").toString("base64url");
    const signature = crypto
        .createHmac("sha256", process.env.SESSION_SECRET)
        .update(payload)
        .digest("base64url");
    const secure = req.headers["x-forwarded-proto"] === "https"
        ? "; Secure"
        : "";
    res.setHeader("Set-Cookie",
        "campusgig.sid=" + payload + "." + signature +
        "; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400" + secure);
}

app.use(function (req, res, next) {
    req.session = {
        user: null,
        regenerate: function (callback) {
            req.session.user = null;
            req._sessionChanged = true;
            callback(null);
        },
        destroy: function (callback) {
            req.session.user = null;
            req._sessionChanged = true;
            callback(null);
        }
    };

    const rawCookie = req.headers.cookie || "";
    const match = rawCookie.match(/(?:^|;\s*)campusgig\.sid=([^;]+)/);
    if (match) {
        const parts = match[1].split(".");
        if (parts.length === 2) {
            const payload = parts[0];
            const signature = parts[1];
            const expected = crypto
                .createHmac("sha256", process.env.SESSION_SECRET)
                .update(payload)
                .digest("base64url");
            if (signature.length === expected.length &&
                crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
                try {
                    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
                    if (decoded.expires && decoded.expires > Date.now()) {
                        req.session.user = decoded.user;
                    }
                } catch (error) {
                    req.session.user = null;
                }
            }
        }
    }
    next();
});

function sendError(res, status, message) {
    return res.status(status).json({ error: message });
}

function requireUser(req, res, next) {
    if (!req.session.user) {
        return sendError(res, 401, "Please sign in to continue.");
    }

    next();
}

function requireRole(role) {
    return function (req, res, next) {
        if (!req.session.user) {
            return sendError(res, 401, "Please sign in to continue.");
        }

        if (req.session.user.role !== role) {
            return sendError(res, 403, "This action is not available for your account.");
        }

        next();
    };
}

function createSession(req, res, user) {
    return new Promise(function (resolve, reject) {
        req.session.regenerate(function (error) {
            if (error) {
                reject(error);
                return;
            }

            req.session.user = {
                id: user.user_id,
                username: user.username,
                email: user.email,
                role: user.role
            };
            setSessionCookie(req, res);
            resolve();
        });
    });
}

function getGigInput(body) {
    body = body && typeof body === "object" ? body : {};
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string"
        ? body.description.trim()
        : "";
    const location = typeof body.location === "string" ? body.location.trim() : "";
    const categoryId = typeof body.category_id === "number"
        ? body.category_id
        : typeof body.category_id === "string" && body.category_id.trim()
            ? Number(body.category_id)
            : NaN;
    const pay = typeof body.pay === "number"
        ? body.pay
        : typeof body.pay === "string" && body.pay.trim()
            ? Number(body.pay)
            : NaN;

    if (!title || title.length > 100) {
        return { error: "Enter a gig title of up to 100 characters." };
    }

    if (!description) {
        return { error: "Enter a description for the gig." };
    }
    if (location.length > 100) {
        return { error: "Location must be 100 characters or fewer." };
    }
    if (!Number.isInteger(categoryId) || categoryId < 1) {
        return { error: "Choose a valid gig category." };
    }
    if (!Number.isFinite(pay) || pay < 0 || pay > 99999999.99) {
        return { error: "Enter a valid payment amount." };
    }

    return {
        value: {
            title: title,
            description: description,
            location: location || null,
            categoryId: categoryId,
            pay: pay
        }
    };
}

function normalizeStudyYear(year) {
    const numericYear = Number(year);
    if (!Number.isFinite(numericYear) || numericYear < 1) {
        return null;
    }
    return numericYear >= 2000 ? numericYear - 2000 : numericYear;
}

app.get("/api/health", async function (req, res, next) {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "ok" });
    } catch (error) {
        next(error);
    }
});

app.get("/api/session", function (req, res) {
    res.json({ user: req.session.user || null });
});

app.post("/api/auth/register", async function (req, res, next) {
    try {
        const username = typeof req.body.username === "string"
            ? req.body.username.trim()
            : "";
        const email = typeof req.body.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";
        const password = typeof req.body.password === "string"
            ? req.body.password
            : "";
        const role = req.body.role;

        if (!username || username.length > 50) {
            return sendError(res, 400, "Enter a username of up to 50 characters.");
        }
        if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return sendError(res, 400, "Enter a valid email address.");
        }
        if (password.length < 8) {
            return sendError(res, 400, "Password must be at least 8 characters.");
        }
        if (role !== "student" && role !== "employer") {
            return sendError(res, 400, "Choose Student or Employer as your account type.");
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const [result] = await pool.execute(
            "INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?) RETURNING user_id",
            [username, email, passwordHash, role]
        );
        const user = {
            user_id: result.insertId,
            username: username,
            email: email,
            role: role
        };

        await createSession(req, res, user);
        res.status(201).json({ user: req.session.user });
    } catch (error) {
        if (error.code === "23505") {
            return sendError(res, 409, "That username or email is already registered.");
        }
        next(error);
    }
});

app.post("/api/auth/login", async function (req, res, next) {
    try {
        const email = typeof req.body.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";
        const password = typeof req.body.password === "string"
            ? req.body.password
            : "";

        if (
            process.env.ADMIN_EMAIL
            && process.env.ADMIN_PASSWORD
            && email === process.env.ADMIN_EMAIL.trim().toLowerCase()
        ) {
            if (password !== process.env.ADMIN_PASSWORD) {
                return sendError(res, 401, "Email or password is incorrect.");
            }
            const adminHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
            await pool.execute(
                `INSERT INTO users (username, email, password_hash, role)
                 VALUES ('Campus Admin', ?, ?, 'admin')
                 ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin'`,
                [email, adminHash]
            );
        }

        const [users] = await pool.execute(
            "SELECT user_id, username, email, password_hash, role FROM users WHERE LOWER(email) = ? LIMIT 1",
            [email]
        );
        const user = users[0];

        if (
            !user
            || typeof user.password_hash !== "string"
            || !user.password_hash.startsWith("$2")
            || !(await bcrypt.compare(password, user.password_hash))
        ) {
            return sendError(res, 401, "Email or password is incorrect.");
        }

        await createSession(req, res, user);
        res.json({ user: req.session.user });
    } catch (error) {
        next(error);
    }
});

app.post("/api/auth/logout", requireUser, function (req, res, next) {
    req.session.destroy(function (error) {
        if (error) {
            next(error);
            return;
        }
        setSessionCookie(req, res);
        res.json({ message: "Signed out." });
    });
});

app.get("/api/categories", async function (req, res, next) {
    try {
        const [categories] = await pool.execute(
            "SELECT category_id, category_name FROM gig_categories ORDER BY category_name"
        );
        res.json({ categories: categories });
    } catch (error) {
        next(error);
    }
});

const gigSelect = `
    SELECT g.gig_id, g.employer_id, g.category_id, g.title, g.description,
        g.location, g.pay, g.posted_at, c.category_name, u.username AS employer_name,
        (SELECT COUNT(*) FROM applications a WHERE a.gig_id = g.gig_id) AS application_count
    FROM gigs g
    JOIN gig_categories c ON c.category_id = g.category_id
    JOIN users u ON u.user_id = g.employer_id
`;

app.get("/api/gigs", async function (req, res, next) {
    try {
        let query = gigSelect;
        let parameters = [];

        if (req.query.mine === "true") {
            if (!req.session.user || req.session.user.role !== "employer") {
                return sendError(res, 403, "Sign in as an employer to view your gigs.");
            }
            query += " WHERE g.employer_id = ?";
            parameters = [req.session.user.id];
        }

        query += " ORDER BY g.posted_at DESC LIMIT 100";
        const [gigs] = await pool.execute(query, parameters);
        res.json({ gigs: gigs });
    } catch (error) {
        next(error);
    }
});

app.get("/api/gigs/:id", async function (req, res, next) {
    try {
        const [gigs] = await pool.execute(
            gigSelect + " WHERE g.gig_id = ? LIMIT 1",
            [req.params.id]
        );

        if (!gigs[0]) {
            return sendError(res, 404, "That gig could not be found.");
        }

        res.json({ gig: gigs[0] });
    } catch (error) {
        next(error);
    }
});

app.post("/api/gigs", requireRole("employer"), async function (req, res, next) {
    try {
        const input = getGigInput(req.body);
        if (input.error) {
            return sendError(res, 400, input.error);
        }

        const [result] = await pool.execute(
            "INSERT INTO gigs (employer_id, category_id, title, description, location, pay) VALUES (?, ?, ?, ?, ?, ?) RETURNING gig_id",
            [
                req.session.user.id,
                input.value.categoryId,
                input.value.title,
                input.value.description,
                input.value.location,
                input.value.pay
            ]
        );

        res.status(201).json({ gig_id: result.insertId });
    } catch (error) {
        if (error.code === "23503") {
            return sendError(res, 400, "Choose a category that exists.");
        }
        next(error);
    }
});

app.put("/api/gigs/:id", requireRole("employer"), async function (req, res, next) {
    try {
        const input = getGigInput(req.body);
        if (input.error) {
            return sendError(res, 400, input.error);
        }

        const [ownedGigs] = await pool.execute(
            "SELECT gig_id FROM gigs WHERE gig_id = ? AND employer_id = ?",
            [req.params.id, req.session.user.id]
        );
        if (!ownedGigs[0]) {
            return sendError(res, 404, "That gig could not be found in your account.");
        }

        await pool.execute(
            `UPDATE gigs
             SET category_id = ?, title = ?, description = ?, location = ?, pay = ?
             WHERE gig_id = ? AND employer_id = ?`,
            [
                input.value.categoryId,
                input.value.title,
                input.value.description,
                input.value.location,
                input.value.pay,
                req.params.id,
                req.session.user.id
            ]
        );

        res.json({ message: "Gig updated." });
    } catch (error) {
        next(error);
    }
});

app.delete("/api/gigs/:id", requireRole("employer"), async function (req, res, next) {
    try {
        const [result] = await pool.execute(
            "DELETE FROM gigs WHERE gig_id = ? AND employer_id = ?",
            [req.params.id, req.session.user.id]
        );

        if (result.affectedRows === 0) {
            return sendError(res, 404, "That gig could not be found in your account.");
        }

        res.json({ message: "Gig deleted." });
    } catch (error) {
        next(error);
    }
});

app.post("/api/gigs/:id/applications", requireRole("student"), async function (req, res, next) {
    try {
        const message = typeof req.body.message === "string"
            ? req.body.message.trim()
            : "";

        if (!message || message.length > 1000) {
            return sendError(res, 400, "Enter a message of up to 1,000 characters.");
        }

        const [gigs] = await pool.execute(
            "SELECT employer_id FROM gigs WHERE gig_id = ?",
            [req.params.id]
        );
        if (!gigs[0]) {
            return sendError(res, 404, "That gig could not be found.");
        }
        if (gigs[0].employer_id === req.session.user.id) {
            return sendError(res, 400, "You cannot apply to your own gig.");
        }

        const [result] = await pool.execute(
            "INSERT INTO applications (gig_id, student_id, message) VALUES (?, ?, ?) RETURNING application_id",
            [req.params.id, req.session.user.id, message]
        );
        res.status(201).json({ application_id: result.insertId });
    } catch (error) {
        if (error.code === "23505") {
            return sendError(res, 409, "You have already applied to this gig.");
        }
        next(error);
    }
});

app.get("/api/profile", requireRole("student"), async function (req, res, next) {
    try {
        const [profiles] = await pool.execute(
            `SELECT u.username, u.email, u.phone,
                    sp.full_name, sp.major, sp.year_of_study, sp.resume_link
             FROM users u
             LEFT JOIN student_profiles sp ON sp.user_id = u.user_id
             WHERE u.user_id = ?
             LIMIT 1`,
            [req.session.user.id]
        );

        const profile = profiles[0] || null;
        if (profile) {
            profile.year_of_study = normalizeStudyYear(profile.year_of_study);
        }
        res.json({ profile: profile });
    } catch (error) {
        next(error);
    }
});

app.put("/api/profile", requireRole("student"), async function (req, res, next) {
    try {
        const fullName = typeof req.body.full_name === "string"
            ? req.body.full_name.trim()
            : "";
        const email = typeof req.body.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";
        const phone = typeof req.body.phone === "string"
            ? req.body.phone.trim()
            : "";
        const major = typeof req.body.major === "string"
            ? req.body.major.trim()
            : "";
        const year = typeof req.body.year_of_study === "number"
            ? req.body.year_of_study
            : typeof req.body.year_of_study === "string" && req.body.year_of_study
                ? Number(req.body.year_of_study)
                : null;
        const resumeLink = typeof req.body.resume_link === "string"
            ? req.body.resume_link.trim()
            : "";

        if (!fullName || fullName.length > 100) {
            return sendError(res, 400, "Enter a full name of up to 100 characters.");
        }
        if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return sendError(res, 400, "Enter a valid email address.");
        }
        if (phone.length > 15) {
            return sendError(res, 400, "Phone number must be 15 characters or fewer.");
        }
        if (major.length > 100) {
            return sendError(res, 400, "Course or major must be 100 characters or fewer.");
        }
        if (year !== null && (!Number.isInteger(year) || year < 1 || year > 4)) {
            return sendError(res, 400, "Choose a valid year of study.");
        }
        if (resumeLink.length > 255) {
            return sendError(res, 400, "Resume link must be 255 characters or fewer.");
        }

        await pool.execute(
            "UPDATE users SET email = ?, phone = ? WHERE user_id = ?",
            [email, phone || null, req.session.user.id]
        );
        await pool.execute(
            `INSERT INTO student_profiles (user_id, full_name, major, year_of_study, resume_link)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (user_id) DO UPDATE SET
                 full_name = EXCLUDED.full_name,
                 major = EXCLUDED.major,
                 year_of_study = EXCLUDED.year_of_study,
                 resume_link = EXCLUDED.resume_link`,
            [req.session.user.id, fullName, major || null, year, resumeLink || null]
        );

        req.session.user.email = email;
        res.json({ message: "Profile updated." });
    } catch (error) {
        if (error.code === "23505") {
            return sendError(res, 409, "That email is already registered.");
        }
        next(error);
    }
});

app.put("/api/applications/:id/status", requireRole("employer"), async function (req, res, next) {
    try {
        const status = req.body.status;
        if (!["pending", "accepted", "rejected"].includes(status)) {
            return sendError(res, 400, "Choose a valid application status.");
        }

        const [owned] = await pool.execute(
            `SELECT a.application_id
             FROM applications a
             JOIN gigs g ON g.gig_id = a.gig_id
             WHERE a.application_id = ? AND g.employer_id = ?
             LIMIT 1`,
            [req.params.id, req.session.user.id]
        );
        if (!owned[0]) {
            return sendError(res, 404, "That application could not be found in your account.");
        }

        await pool.execute(
            "UPDATE applications SET status = ? WHERE application_id = ?",
            [status, req.params.id]
        );
        res.json({ message: "Application status updated." });
    } catch (error) {
        next(error);
    }
});

app.get("/api/dashboard/student", requireRole("student"), async function (req, res, next) {
    try {
        const [[counts]] = await pool.execute(
            `SELECT
                (SELECT COUNT(*) FROM applications WHERE student_id = ?) AS total,
                (SELECT COUNT(*) FROM applications WHERE student_id = ? AND status = 'pending') AS pending,
                (SELECT COUNT(*) FROM gigs) AS available`,
            [req.session.user.id, req.session.user.id]
        );
        const [applications] = await pool.execute(
            `SELECT g.title, a.status, a.applied_at
             FROM applications a JOIN gigs g ON g.gig_id = a.gig_id
             WHERE a.student_id = ? ORDER BY a.applied_at DESC LIMIT 5`,
            [req.session.user.id]
        );
        const [gigs] = await pool.execute(
            gigSelect + " ORDER BY g.posted_at DESC LIMIT 3"
        );
        const [profiles] = await pool.execute(
            `SELECT full_name, major, year_of_study FROM student_profiles WHERE user_id = ? LIMIT 1`,
            [req.session.user.id]
        );
        const profile = profiles[0] || null;
        if (profile) {
            profile.year_of_study = normalizeStudyYear(profile.year_of_study);
        }
        res.json({ counts: counts, applications: applications, gigs: gigs, profile: profile });
    } catch (error) {
        next(error);
    }
});

app.get("/api/dashboard/employer", requireRole("employer"), async function (req, res, next) {
    try {
        const [[counts]] = await pool.execute(
            `SELECT
                (SELECT COUNT(*) FROM gigs WHERE employer_id = ?) AS gigs,
                (SELECT COUNT(*) FROM applications a JOIN gigs g ON g.gig_id = a.gig_id WHERE g.employer_id = ?) AS applications,
                (SELECT COUNT(*) FROM applications a JOIN gigs g ON g.gig_id = a.gig_id WHERE g.employer_id = ? AND a.status = 'pending') AS pending`,
            [req.session.user.id, req.session.user.id, req.session.user.id]
        );
        const [gigs] = await pool.execute(
            gigSelect + " WHERE g.employer_id = ? ORDER BY g.posted_at DESC LIMIT 5",
            [req.session.user.id]
        );
        res.json({ counts: counts, gigs: gigs });
    } catch (error) {
        next(error);
    }
});

app.get("/api/admin/stats", requireRole("admin"), async function (req, res, next) {
    try {
        const [[counts]] = await pool.execute(
            `SELECT
                (SELECT COUNT(*) FROM users) AS users,
                (SELECT COUNT(*) FROM gigs) AS gigs,
                (SELECT COUNT(*) FROM applications) AS applications`
        );
        res.json({ counts: counts });
    } catch (error) {
        next(error);
    }
});

app.get("/api/admin/users", requireRole("admin"), async function (req, res, next) {
    try {
        const [users] = await pool.execute(
            `SELECT user_id, username, email, phone, role, created_at
             FROM users ORDER BY created_at DESC`
        );
        res.json({ users: users });
    } catch (error) {
        next(error);
    }
});

app.get("/api/admin/gigs", requireRole("admin"), async function (req, res, next) {
    try {
        const [gigs] = await pool.execute(
            gigSelect + " ORDER BY g.posted_at DESC LIMIT 100"
        );
        res.json({ gigs: gigs });
    } catch (error) {
        next(error);
    }
});

app.delete("/api/admin/gigs/:id", requireRole("admin"), async function (req, res, next) {
    try {
        const [result] = await pool.execute("DELETE FROM gigs WHERE gig_id = ?", [req.params.id]);
        if (result.affectedRows === 0) {
            return sendError(res, 404, "That gig could not be found.");
        }
        res.json({ message: "Gig deleted." });
    } catch (error) {
        next(error);
    }
});

app.delete("/api/admin/users/:id", requireRole("admin"), async function (req, res, next) {
    try {
        if (Number(req.params.id) === req.session.user.id) {
            return sendError(res, 400, "You cannot delete the account you are currently using.");
        }
        const [result] = await pool.execute("DELETE FROM users WHERE user_id = ?", [req.params.id]);
        if (result.affectedRows === 0) {
            return sendError(res, 404, "That user could not be found.");
        }
        res.json({ message: "User deleted." });
    } catch (error) {
        next(error);
    }
});

app.get("/api/admin/activity", requireRole("admin"), async function (req, res, next) {
    try {
        const [activity] = await pool.execute(
            `SELECT 'Gig posted' AS type, g.posted_at AS occurred_at,
                    CONCAT(u.username, ' posted ', g.title) AS description
             FROM gigs g JOIN users u ON u.user_id = g.employer_id
             UNION ALL
             SELECT 'Application submitted' AS type, a.applied_at AS occurred_at,
                    CONCAT(s.username, ' applied for ', g.title) AS description
             FROM applications a
             JOIN users s ON s.user_id = a.student_id
             JOIN gigs g ON g.gig_id = a.gig_id
             UNION ALL
             SELECT 'Account registered' AS type, u.created_at AS occurred_at,
                    CONCAT(u.username, ' registered as ', u.role) AS description
             FROM users u
             ORDER BY occurred_at DESC
             LIMIT 30`
        );
        res.json({ activity: activity });
    } catch (error) {
        next(error);
    }
});

app.get("/api/applications/mine", requireRole("student"), async function (req, res, next) {
    try {
        const [applications] = await pool.execute(
            `SELECT a.application_id, a.status, a.applied_at, a.message,
                g.gig_id, g.title, g.pay, g.location, c.category_name,
                u.username AS employer_name
             FROM applications a
             JOIN gigs g ON g.gig_id = a.gig_id
             JOIN gig_categories c ON c.category_id = g.category_id
             JOIN users u ON u.user_id = g.employer_id
             WHERE a.student_id = ?
             ORDER BY a.applied_at DESC`,
            [req.session.user.id]
        );
        res.json({ applications: applications });
    } catch (error) {
        next(error);
    }
});

app.get("/api/applications/employer", requireRole("employer"), async function (req, res, next) {
    try {
        const [applications] = await pool.execute(
            `SELECT a.application_id, a.status, a.applied_at, a.message,
                g.title, s.username AS student_name, sp.major
             FROM applications a
             JOIN gigs g ON g.gig_id = a.gig_id
             JOIN users s ON s.user_id = a.student_id
             LEFT JOIN student_profiles sp ON sp.user_id = s.user_id
             WHERE g.employer_id = ?
             ORDER BY a.applied_at DESC`,
            [req.session.user.id]
        );
        res.json({ applications: applications });
    } catch (error) {
        next(error);
    }
});

app.use("/api", function (req, res) {
    sendError(res, 404, "API endpoint not found.");
});

app.use(express.static(path.join(__dirname, "..", "frontend")));

app.use(function (error, req, res, next) {
    if (res.headersSent) {
        next(error);
        return;
    }

    console.error("Campus Gig request failed:", error.message);
    res.status(500).json({
        error: "The request could not be completed. Check the server and database settings."
    });
});

async function startServer() {
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
        const adminEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
        const adminPassword = process.env.ADMIN_PASSWORD;
        if (adminPassword.length >= 8) {
            const adminHash = await bcrypt.hash(adminPassword, 10);
            await pool.execute(
                `INSERT INTO users (username, email, password_hash, role)
                 VALUES ('Campus Admin', ?, ?, 'admin')
                 ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin'`,
                [adminEmail, adminHash]
            );
        }
    }

    const connection = await pool.connect();
    connection.release();

    const port = Number(process.env.PORT || 3000);
    app.listen(port, function () {
        console.log("Campus Gig is running at http://localhost:" + port);
    });
}

if (require.main === module) {
    startServer().catch(function (error) {
        console.error("Campus Gig could not connect to the database:", error.message);
        process.exitCode = 1;
    });
}

module.exports = app;
