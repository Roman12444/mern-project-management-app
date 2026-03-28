# ProjectHub

A fullstack project management web app built with Node.js, Express, React, MongoDB, and Socket.IO. Supports real-time messaging, task tracking, project management, and user settings — built from scratch as a portfolio project.

---

## Features

| Module | Status | Description |
|--------|--------|-------------|
| Authentication | ✅ Real | Register, login, JWT-based sessions |
| Dashboard | ✅ Real | Live stats, task breakdown, recent activity feed |
| Projects | ✅ Real | Create, edit, delete projects with status and progress |
| Tasks | ✅ Real | Create, edit, delete tasks with priority and status |
| Messages | ✅ Real | Real-time 1-to-1 chat via Socket.IO, unread counters |
| Settings | ✅ Real | Update name, email, and password |
| Reports | 🚧 Demo | Placeholder only — no backend data yet |

---

## Tech Stack

**Backend**
- Node.js + Express 4
- MongoDB + Mongoose 8
- Socket.IO 4 (real-time messaging)
- JSON Web Tokens (jsonwebtoken)
- bcryptjs (password hashing)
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
│   ├── routes/         # Express routers: auth, projects, tasks, dashboard, settings, messages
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
- The CRA dev proxy forwards `/api/*` to `localhost:5000`

---

## Screenshots

> _Add screenshots here after deployment or local capture._

**Dashboard**
<!-- ![Dashboard](screenshots/dashboard.png) -->

**Projects**
<!-- ![Projects](screenshots/projects.png) -->

**Tasks**
<!-- ![Tasks](screenshots/tasks.png) -->

**Messages**
<!-- ![Messages](screenshots/messages.png) -->

**Settings**
<!-- ![Settings](screenshots/settings.png) -->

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

## Current Status

| Module | Backend | Frontend | Notes |
|--------|---------|----------|-------|
| Auth | ✅ Real | ✅ Real | Register, login, JWT, auto-logout on expiry |
| Dashboard | ✅ Real | ✅ Real | Live counts, task breakdown, activity feed |
| Projects | ✅ Real | ✅ Real | Full CRUD, status, progress, due date |
| Tasks | ✅ Real | ✅ Real | Full CRUD, priority, status, project link |
| Messages | ✅ Real | ✅ Real | Real-time via Socket.IO, unread badges |
| Settings | ✅ Real | ✅ Real | Profile edit, password change |
| Reports | 🚧 Demo | 🚧 Demo | Placeholder — no data backend yet |

---

## Known Limitations

- **Reports** — UI placeholder only; no report generation or data backend has been built yet
- **Message notifications** — No browser push notifications; unread counts update on next Dashboard load
- **Typing indicators** — Not implemented in the Messages UI
- **Online/offline presence** — User online status is not tracked or displayed
- **Message pagination** — The database layer is pagination-ready (indexed by `conversation + createdAt`), but the UI loads the most recent messages without a "load more" control yet

---

## Security / Production Notes

- **Environment variables are required** — The app will not start correctly without a valid `MONGO_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN` set in `backend/.env`
- **JWT secret strength** — In production (`NODE_ENV=production`), the server will refuse to start if `JWT_SECRET` is missing, shorter than 32 characters, or matches a known weak default. Use the generation command above.
- **CORS** — Set `CLIENT_ORIGIN` to your exact frontend domain in production. Do not use wildcard origins.
- **Rate limiting** — Auth routes (`/api/auth`) are limited to 15 requests per 15 minutes per IP to reduce brute-force risk.
- **Reports is demo-only** — The Reports module does not expose any real data and is safe to leave as a placeholder.
- **Rotate secrets before deploying** — If you cloned this repo and copied `.env.example`, generate fresh values for `JWT_SECRET` and `MONGO_URI` before going live.

---

## Future Improvements

- Implement Reports with real aggregated data (project/task analytics, charts)
- Add browser push notifications for new messages
- Add typing indicators and online/offline presence in Messages
- Add pagination UI for message history
- Add project member collaboration (multi-user projects)
- Add task due dates, reminders, and calendar view
- Add email verification on registration
- Write API integration tests

---

## Deployment Notes

> _Fill in when deploying._

- **Backend** — Can be deployed to Railway, Render, Fly.io, or any Node.js host. Set all `backend/.env` variables as environment variables in your hosting dashboard.
- **Frontend** — Run `npm run build` inside `frontend/`, then deploy the `build/` folder to Netlify, Vercel, or any static host.
- **Socket.IO** — Ensure your backend host supports persistent WebSocket connections (most modern hosts do).
- **CORS** — Update `CLIENT_ORIGIN` to your production frontend URL.
- **MongoDB** — Add your production server's IP to the MongoDB Atlas IP allowlist.

---

## License

MIT
