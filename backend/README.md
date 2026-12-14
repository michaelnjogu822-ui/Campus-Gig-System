# Campus Gig local demo

The project uses the existing HTML frontend, a small Node.js API, and the MySQL schema in `../database/cmapus_gig.sql`.

## Run locally

1. Make sure Node.js and MySQL are installed and MySQL is running.
2. In MySQL Workbench, run `../database/cmapus_gig.sql`. To add the sample categories and records, run `../database/seed_data.sql` once afterward. The sample accounts in that file use placeholder password hashes; create accounts through the site to sign in.
3. If you already created the database from the older schema, run `../database/migrations/001_applications_message.sql` once instead of recreating the database. It adds application messages and prevents duplicate applications.
4. If the database came from the older profile schema, run `../database/migrations/002_student_profile_unique.sql` once. It ensures one profile record per student.
5. From the `backend` folder, copy `.env.example` to `.env`, then enter your local MySQL password, a private session secret, and private admin credentials. Keep `.env` on your computer; do not share or commit it.
6. From the `backend` folder, run:

   ```powershell
   npm install
   npm start
   ```

7. Open `http://localhost:3000` in your browser. Do not open the HTML files directly.

## Presentation flow

Create an Employer account, post a gig, and edit or delete it from **Manage gigs**. Then create a Student account, browse the gig, submit an application, and see it under **My applications**. The employer can see received applications under **Applications**.

Accounts, gigs, applications and profiles are saved in MySQL. Server sessions are signed in an HttpOnly cookie, so the API is compatible with serverless hosting.

## Deploy to Vercel

The repository includes a root `vercel.json` for an all-in-one deployment and separate `backend/vercel.json`
and `frontend/vercel.json` configurations for two Vercel projects.

For a backend Vercel project, set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`,
`SESSION_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. A provider may instead supply `DATABASE_URL`;
`DATABASE_URL` is supported directly. Set `DB_SSL=true` when the cloud MySQL provider requires SSL.

For a frontend-only Vercel project, set `API_URL` to the deployed backend URL, then redeploy.
