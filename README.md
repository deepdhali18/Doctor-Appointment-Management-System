# Doctor Appointment App

MERN stack doctor appointment system with patient, doctor, and admin roles.

- Frontend: React 18 (Create React App) on http://localhost:3000
- Backend: Node/Express on http://localhost:5000
- Database: MongoDB

## Features

- Patient registration and login
- Doctor listing with search and specialization filter
- Appointment booking with available-day and time-slot validation
- Appointment status flow: pending, approved, rejected, completed, cancelled
- Patients can reschedule pending or approved appointments instead of cancelling and rebooking, with slot conflict checks and doctor notifications; approved appointments return to pending for re-approval
- Doctor and patient appointment views with status filters
- In-app notifications with deep links to the matching appointment filter
- Admin dashboard with labeled application and appointment status cards, donut charts, a six-month activity trend, ranked specialty/doctor/slot bars, and tabs for doctor applications, doctors, users, appointments, support, and an account audit log
- Analytics account health snapshot for active, deactivated, and deleted patients and doctors
- Monthly analytics for deactivations, activations, deletions, restorations, and self-reactivations, split by admin and self actions
- Support analytics with total, open, and resolved requests, unique requesters, and monthly submissions
- Admin activation/deactivation of user and doctor accounts with notifications and recorded reasons
- Admin soft delete for user and doctor accounts with appointment history preserved
- Deleting a doctor from the Admin Doctors tab removes both the doctor profile and the linked user account, matching doctor self-deletion, and Restore returns both
- Deleted accounts remain visible in the Admin Users and Doctors tabs with a Deleted status and can be restored there
- Self-service account deactivation and deletion for users and doctors with password confirmation
- Self-reactivation on login for accounts deactivated by their owner, with admin-only reactivation for suspensions
- Upcoming appointment guard that blocks self and admin deactivation or deletion while pending or approved appointments exist
- Account evidence panel shown before an admin deactivates or deletes an account, including appointment totals by status, upcoming appointments, account creation date, last login, open support requests, and previous audit actions
- Last login tracking on user and doctor accounts, shown in the Admin Users and Doctors tables and their Excel exports
- Backend-driven account reasons for admin and self-service actions, with an Other free-text option
- Admin deactivation and deletion reasons are required, and all account reasons are validated on the server against the configured options
- Users see the recorded reason when an administrator deactivates or deletes their account
- Contact Admin details shown to blocked accounts, with a public support request form that works without logging in
- Admin support inbox with open and resolved filters, account status, and one-click Activate or Restore for matched accounts
- Support requests notify every admin and never reveal whether an account exists
- Audit log for self and admin deactivation, activation, deletion, restoration, and self-reactivation, plus doctor application approvals and rejections with the admin actor and reason
- Excel (.xlsx) report download for applications, appointments, doctors, users, support requests, and the audit log
- Doctor profile with schedule, blood group, and family disease details

## Requirements

- Node.js 18 or newer
- MongoDB running locally (or a MongoDB Atlas connection string)

## Setup

### 1. Backend

```bash
cd backend
npm install
copy .env.example .env
```

Edit `backend/.env` and set `MONGO_URI` and `SESSION_SECRET`.

Optional support contact settings:

| Variable | Default | Purpose |
| --- | --- | --- |
| `SUPPORT_EMAIL` | `support@mediconnect.com` | Email shown on blocked login and doctor application screens |
| `SUPPORT_PHONE` | empty | Phone number shown with the support details |
| `SUPPORT_HOURS` | `Monday to Friday, 9:00 AM - 6:00 PM` | Support availability text |

These values are also returned by the public `GET /api/support/contact` endpoint.

```bash
npm run seed
npm start
```

Backend runs on http://localhost:5000.

### 2. Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm start
```

Frontend runs on http://localhost:3000.

## Seed accounts

| Role   | Email               | Password  |
| ------ | ------------------- | --------- |
| Admin  | admin@mediconnect.com | admin@123  |

Doctors and patients can be registered from the app.

## Project structure

```
backend/
  config/        database connection
  controllers/   request handlers
  middleware/    auth and role guards
  models/        Mongoose schemas
  routes/        API routes
  seed.js        seed data
  server.js      Express entry point
frontend/
  src/
    components/  shared UI components
    context/     authentication context
    pages/       route pages
    services/    API client
    App.js       routes
```

## API base URL

The frontend calls `http://localhost:5000/api`. To use a different backend host, update the base URL in `frontend/src/services/api.js`.
