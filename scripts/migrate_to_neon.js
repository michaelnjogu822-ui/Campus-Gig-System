const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "backend", ".env") });
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local") });

const mysql = require("mysql2/promise");
const { Pool } = require("pg");

async function migrate() {
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is missing.");
    }

    const mysqlPool = await mysql.createPool({
        host: process.env.MIGRATION_DB_HOST || "localhost",
        port: Number(process.env.MIGRATION_DB_PORT || 3306),
        user: process.env.MIGRATION_DB_USER || "root",
        password: process.env.MIGRATION_DB_PASSWORD || process.env.DB_PASSWORD || "",
        database: process.env.MIGRATION_DB_NAME || "campus_gig_system",
        decimalNumbers: true
    });
    const pg = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        await pg.query("BEGIN");

        const [users] = await mysqlPool.query("SELECT * FROM users");
        for (const user of users) {
            await pg.query(
                `INSERT INTO users (user_id, username, email, password_hash, phone, role, created_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7)
                 ON CONFLICT (user_id) DO UPDATE SET
                    username=EXCLUDED.username, email=EXCLUDED.email,
                    password_hash=EXCLUDED.password_hash, phone=EXCLUDED.phone,
                    role=EXCLUDED.role, created_at=EXCLUDED.created_at`,
                [user.user_id, user.username, user.email, user.password_hash, user.phone, user.role, user.created_at]
            );
        }

        const [profiles] = await mysqlPool.query("SELECT * FROM student_profiles");
        for (const profile of profiles) {
            await pg.query(
                `INSERT INTO student_profiles (profile_id,user_id,full_name,major,year_of_study,resume_link)
                 VALUES ($1,$2,$3,$4,$5,$6)
                 ON CONFLICT (profile_id) DO UPDATE SET
                    user_id=EXCLUDED.user_id, full_name=EXCLUDED.full_name,
                    major=EXCLUDED.major, year_of_study=EXCLUDED.year_of_study,
                    resume_link=EXCLUDED.resume_link`,
                [profile.profile_id, profile.user_id, profile.full_name, profile.major,
                    profile.year_of_study
                        ? (Number(profile.year_of_study) >= 2000
                            ? Number(profile.year_of_study) - 2000
                            : Number(profile.year_of_study))
                        : null,
                    profile.resume_link]
            );
        }

        const [categories] = await mysqlPool.query("SELECT * FROM gig_categories");
        for (const category of categories) {
            await pg.query(
                `INSERT INTO gig_categories(category_id,category_name,description)
                 VALUES ($1,$2,$3)
                 ON CONFLICT (category_id) DO UPDATE SET
                    category_name=EXCLUDED.category_name, description=EXCLUDED.description`,
                [category.category_id, category.category_name, category.description]
            );
        }

        const [gigs] = await mysqlPool.query("SELECT * FROM gigs");
        for (const gig of gigs) {
            await pg.query(
                `INSERT INTO gigs(gig_id,employer_id,category_id,title,description,location,pay,posted_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                 ON CONFLICT (gig_id) DO UPDATE SET
                    employer_id=EXCLUDED.employer_id, category_id=EXCLUDED.category_id,
                    title=EXCLUDED.title, description=EXCLUDED.description,
                    location=EXCLUDED.location, pay=EXCLUDED.pay, posted_at=EXCLUDED.posted_at`,
                [gig.gig_id, gig.employer_id, gig.category_id, gig.title, gig.description,
                    gig.location, gig.pay, gig.posted_at]
            );
        }

        const [applications] = await mysqlPool.query("SELECT * FROM applications");
        for (const application of applications) {
            await pg.query(
                `INSERT INTO applications(application_id,gig_id,student_id,message,status,applied_at)
                 VALUES ($1,$2,$3,$4,$5,$6)
                 ON CONFLICT (application_id) DO UPDATE SET
                    gig_id=EXCLUDED.gig_id, student_id=EXCLUDED.student_id,
                    message=EXCLUDED.message, status=EXCLUDED.status,
                    applied_at=EXCLUDED.applied_at`,
                [application.application_id, application.gig_id, application.student_id,
                    application.message || null, application.status, application.applied_at]
            );
        }

        const [reviews] = await mysqlPool.query("SELECT * FROM reviews");
        for (const review of reviews) {
            await pg.query(
                `INSERT INTO reviews(review_id,gig_id,student_id,rating,comment,created_at)
                 VALUES ($1,$2,$3,$4,$5,$6)
                 ON CONFLICT (review_id) DO UPDATE SET
                    gig_id=EXCLUDED.gig_id, student_id=EXCLUDED.student_id,
                    rating=EXCLUDED.rating, comment=EXCLUDED.comment,
                    created_at=EXCLUDED.created_at`,
                [review.review_id, review.gig_id, review.student_id, review.rating,
                    review.comment, review.created_at]
            );
        }

        const [contracts] = await mysqlPool.query("SELECT * FROM contracts");
        for (const contract of contracts) {
            await pg.query(
                `INSERT INTO contracts(contract_id,gig_id,student_id,employer_id,start_date,end_date,status,created_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                 ON CONFLICT (contract_id) DO UPDATE SET
                    gig_id=EXCLUDED.gig_id, student_id=EXCLUDED.student_id,
                    employer_id=EXCLUDED.employer_id, start_date=EXCLUDED.start_date,
                    end_date=EXCLUDED.end_date, status=EXCLUDED.status,
                    created_at=EXCLUDED.created_at`,
                [contract.contract_id, contract.gig_id, contract.student_id, contract.employer_id,
                    contract.start_date, contract.end_date, contract.status, contract.created_at]
            );
        }

        await pg.query("SELECT setval(pg_get_serial_sequence('users','user_id'), COALESCE(MAX(user_id),1), true) FROM users");
        await pg.query("SELECT setval(pg_get_serial_sequence('student_profiles','profile_id'), COALESCE(MAX(profile_id),1), true) FROM student_profiles");
        await pg.query("SELECT setval(pg_get_serial_sequence('gig_categories','category_id'), COALESCE(MAX(category_id),1), true) FROM gig_categories");
        await pg.query("SELECT setval(pg_get_serial_sequence('gigs','gig_id'), COALESCE(MAX(gig_id),1), true) FROM gigs");
        await pg.query("SELECT setval(pg_get_serial_sequence('applications','application_id'), COALESCE(MAX(application_id),1), true) FROM applications");
        await pg.query("SELECT setval(pg_get_serial_sequence('reviews','review_id'), COALESCE(MAX(review_id),1), true) FROM reviews");
        await pg.query("SELECT setval(pg_get_serial_sequence('contracts','contract_id'), COALESCE(MAX(contract_id),1), true) FROM contracts");

        await pg.query("COMMIT");
        console.log("Campus Gig data migrated to Neon.");
    } catch (error) {
        await pg.query("ROLLBACK");
        throw error;
    } finally {
        await mysqlPool.end();
        await pg.end();
    }
}

migrate().catch(function (error) {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
});
