# ProjectHub

A fullstack project management web app built with Node.js, Express, React, MongoDB, and Socket.IO. Supports real-time messaging, task tracking, project management, reports, and user settings — built from scratch as a portfolio project.

---

## Features

| Module | Status | Description |
|--------|--------|-------------|
| Authentication | Real | Register, login, JWT-based sessions |
| Dashboard | Real | Live stats, task breakdown, recent activity feed |
| Projects | Real | Create, edit, delete projects with status, computed progress, task linking |
| Tasks | Real | Create, edit, delete tasks with priority, status, project linking |
| Messages | Real | Real-time 1-to-1 chat via Socket.IO, unread counters |
| Settings | Real | Profile edit, password change, avatar upload/remove, account deletion |
| Reports | Real | Live analytics — task/project breakdowns, completion rate, 7-day trend |

---

## Tech Stack

**Backend**
- Node.js + Express 4
- MongoDB + Mongoose 8
- Socket.IO 4 (real-time messaging)
- JSON Web Tokens (jsonwebtoken)
- bcryptjs (password hashing)
- multer (avatar file uploads)
- helmet (HTTP security headers)
- express-rate-limit (brute-force protection)

**Frontend**
- React 18
- React Router v6
- Axios
- Socket.IO Client 4
- Plain CSS (no UI framework)

---

## Architecture Overview

```
my-first-project/
├── backend/
│   ├── config/         # MongoDB connection
│   ├── controllers/    # Business logic (messages)
│   ├── middleware/     # JWT auth middleware
│   ├── models/         # Mongoose models: User, Project, Task, Conversation, Message
│   ├── routes/         # Express routers: auth, projects, tasks, dashboard, settings, messages, reports
│   ├── uploads/        # User-uploaded files (avatars)
│   ├── socket.js       # Socket.IO init + JWT auth middleware
│   └── server.js       # Entry point, middleware stack, error handlers
└── frontend/
    └── src/
        ├── components/ # Layout, PrivateRoute, shared CSS
        ├── context/    # AuthContext (global auth state + axios interceptor)
        └── pages/      # Dashboard, Projects, Tasks, Messages, Settings, Reports
```

**Data flow:**
- All API calls go through Axios with a Bearer token set in `axios.defaults.headers`
- A global 401 interceptor in `AuthContext` auto-logs out on expired tokens
- Messages use Socket.IO rooms (one per user ID) for real-time delivery
- The CRA dev proxy forwards `/api/*` requests to the backend automatically
- Project progress is computed from linked task statuses (never stored manually)
- Avatar images are served as static files from `backend/uploads/avatars/`

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+
- A MongoDB database (MongoDB Atlas free tier works)

### 1. Clone the repo

```bash
git clone https://github.com/yourusername/my-first-project.git
cd my-first-project
```

### 2. Backend setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env and fill in your values (see Environment Variables below)
```

### 3. Frontend setup

```bash
cd ../frontend
npm install
# Optional: copy .env.example to .env if you need to override the socket URL
cp .env.example .env
```

---

## Environment Variables

### Backend — `backend/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGO_URI` | Yes | MongoDB connection string (Atlas or local) |
| `JWT_SECRET` | Yes | Long random string — minimum 32 characters |
| `CLIENT_ORIGIN` | Yes | Frontend URL for CORS (e.g. `http://localhost:3000`) |
| `PORT` | No | Server port — defaults to `5000` |

Generate a secure JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### Frontend — `frontend/.env` (optional)

| Variable | Required | Description |
|----------|----------|-------------|
| `REACT_APP_SOCKET_URL` | No | WebSocket backend URL — defaults to `http://localhost:5000` |

---

## Running Locally

Open two terminals:

**Terminal 1 — Backend**
```bash
cd backend
npm run dev
# Server starts on http://localhost:5000
```

**Terminal 2 — Frontend**
```bash
cd frontend
npm start
# App opens on http://localhost:3000
```

The frontend proxies all `/api/*` requests to the backend automatically (configured in `frontend/package.json`).

---

## Security Notes

### Environment variables
- **Never commit `.env` files** — they contain secrets (`JWT_SECRET`, `MONGO_URI`).
- In production (`NODE_ENV=production`), the server refuses to start if `JWT_SECRET` is missing, shorter than 32 characters, or matches a known weak default.
- Generate fresh values for `JWT_SECRET` and `MONGO_URI` before deploying.

### Authentication and sessions
- Passwords are hashed with bcryptjs (cost factor 10). Plaintext passwords are never stored.
- JWTs contain only the user ID — no sensitive data in the token payload.
- The auth middleware fetches fresh user data from the database on every request, so deleted accounts and profile changes are reflected immediately.
- Auth routes are rate-limited (15 requests per 15 minutes per IP).

### Avatar uploads
- Accepted formats: JPG, JPEG, PNG, WebP only.
- Maximum file size: 2 MB.
- Both MIME type and file extension are validated server-side.
- Files are stored in `backend/uploads/avatars/` and served via `express.static` with dotfile access denied.
- Old avatar files are removed when a new one is uploaded or when the avatar is deleted.
- Avatars are cleaned up when an account is deleted.

### Account deletion
- Requires the user's current password for confirmation.
- Permanently deletes: the user account, all owned projects, all owned tasks, all conversations the user participated in (and their messages), and the avatar file.
- This action cannot be undone. There is no soft-delete or recovery mechanism.
- The endpoint is rate-limited to prevent abuse.

### CORS
- CORS is configured with an explicit `CLIENT_ORIGIN` — not a wildcard.
- Set this to your exact frontend domain in production.

### Input validation
- Name: 1–100 characters, trimmed.
- Email: max 254 characters, validated with regex, lowercased.
- Password: minimum 6 characters on both registration and password change.
- All text inputs are trimmed. ObjectIDs are validated before database queries.

### Rate limiting
- Auth routes (`/api/auth`): 15 requests per 15 minutes.
- Sensitive settings operations (password change, account deletion): 10 requests per 15 minutes.

### What this app does NOT have (production reminders)
- No email verification on registration.
- No CSRF protection (JWT-based auth via Authorization header is inherently CSRF-safe for API calls).
- Notification toggles in Settings are local-only (stored in browser state, not persisted to the server).
- No server-side session revocation — JWTs remain valid until expiry (7 days) unless the account is deleted.

---

## Current Status

| Module | Backend | Frontend | Notes |
|--------|---------|----------|-------|
| Auth | Real | Real | Register, login, JWT, auto-logout on expiry |
| Dashboard | Real | Real | Live counts, task breakdown, activity feed |
| Projects | Real | Real | Full CRUD, status, computed progress from tasks, due date |
| Tasks | Real | Real | Full CRUD, priority, status, project link, inline edit |
| Messages | Real | Real | Real-time via Socket.IO, unread badges |
| Settings | Real | Real | Profile edit, avatar upload/remove, password change, account deletion |
| Reports | Real | Real | Live analytics from MongoDB — task/project breakdowns, trends |

---

## Known Limitations

- **Message notifications** — No browser push notifications; unread counts update on next page load
- **Typing indicators** — Not implemented in the Messages UI
- **Online/offline presence** — User online status is not tracked or displayed
- **Message pagination** — The database layer is pagination-ready (indexed by `conversation + createdAt`), but the UI loads the most recent messages without a "load more" control yet
- **Notification preferences** — The toggles in Settings are saved in browser state only and do not sync across devices or trigger actual email/push delivery

---

## Deployment Notes

> _Fill in when deploying._

- **Backend** — Can be deployed to Railway, Render, Fly.io, or any Node.js host. Set all `backend/.env` variables as environment variables in your hosting dashboard.
- **Frontend** — Run `npm run build` inside `frontend/`, then deploy the `build/` folder to Netlify, Vercel, or any static host.
- **Socket.IO** — Ensure your backend host supports persistent WebSocket connections (most modern hosts do).
- **CORS** — Update `CLIENT_ORIGIN` to your production frontend URL.
- **MongoDB** — Add your production server's IP to the MongoDB Atlas IP allowlist.
- **Uploads** — The `backend/uploads/avatars/` directory must be writable. On ephemeral hosts (Render free tier, etc.) uploaded files will be lost on redeploy — consider an external storage service for production.

---

## License

MIT
