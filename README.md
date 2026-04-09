# ProjectHub

A fullstack project management web app built with the MERN stack and Socket.IO. Features real-time messaging with group chat, team collaboration, task tracking, live analytics, premium email notifications, and a fully responsive UI — built from scratch as a production-quality portfolio project.

---

## Features

### Core Modules

| Module | Description |
|--------|-------------|
| **Authentication** | Register, login, JWT-based sessions with auto-logout on token expiry |
| **Dashboard** | Live stats, task breakdown, recent activity feed with smart icons |
| **Projects** | Full CRUD, status tracking, computed progress from linked tasks, due dates, team members |
| **Tasks** | Full CRUD, priority, status, project linking, inline editing, kanban board layout |
| **Messages** | Real-time 1-on-1 and group chat via Socket.IO, unread counters, sender labels |
| **Reports** | Live analytics — task/project breakdowns by status and priority, completion rate, 7-day trend chart |
| **Settings** | Profile editing, avatar upload/remove, password change, notification preferences, account deletion with full cascade |

### Team Collaboration

- **Shared projects** — Project owners can add team members by email
- **Member permissions** — Members can view projects, create/edit/delete tasks within shared projects; only owners can edit project details, manage members, or delete the project
- **Group chat** — Create project-linked group conversations with all team members; linked chats validate that all participants are project owner or members
- **Team-aware progress** — Project completion percentage is computed from all tasks in the project, not just the owner's
- **Cascade cleanup** — Deleting a shared project removes linked group chat and messages; removing a member auto-removes them from the project's group chat

### Email Notifications

- **Message notifications** — Email when someone sends you a message (includes sender name, preview, group/project context)
- **Due date reminders** — Automated hourly check; sends a reminder 24 hours before a project's due date
- **Weekly summary** — Sent every Monday at 8 AM with project/task/message stats
- **Premium branded templates** — Table-based HTML emails with ProjectHub branding, CTA buttons, and inbox preheader text; compatible with Gmail, Outlook, and Apple Mail
- **Per-user toggle** — Each notification type can be enabled/disabled in Settings, persisted to the database

### Responsive Design

- **Desktop** — Full sidebar + content area using the available width (max 1400px centered)
- **Tablet** — Sidebar auto-collapses to icon-only mode at 1024px
- **Mobile** — Sidebar becomes a slide-out drawer with hamburger toggle at 768px; all grids, forms, and cards reflow to single-column; Messages splits into scrollable thread list + chat pane
- **Touch-friendly** — Finger-friendly tap targets, 16px input fonts to prevent iOS zoom, proper viewport handling

---

## Tech Stack

**Backend**
- Node.js + Express 4
- MongoDB + Mongoose 8
- Socket.IO 4 (real-time messaging)
- JSON Web Tokens (jsonwebtoken)
- bcryptjs (password hashing)
- multer (avatar file uploads)
- nodemailer (SMTP email delivery)
- node-cron (scheduled jobs — due reminders, weekly summaries)
- helmet (HTTP security headers)
- express-rate-limit (brute-force protection)

**Frontend**
- React 18
- React Router v6
- Axios
- Socket.IO Client 4
- lucide-react (SVG icon system)
- Plain CSS with responsive breakpoints (no UI framework)

---

## Architecture Overview

```
my-first-project/
├── backend/
│   ├── config/          # MongoDB connection
│   ├── controllers/     # Business logic (messages)
│   ├── helpers/         # Shared permission helpers (access.js)
│   ├── middleware/       # JWT auth middleware
│   ├── models/          # Mongoose: User, Project, Task, Conversation, Message
│   ├── routes/          # Express: auth, projects, tasks, dashboard, settings, messages, reports
│   ├── services/        # mailer, emailTemplates, scheduler (cron jobs)
│   ├── uploads/         # User-uploaded files (avatars) — gitignored
│   ├── socket.js        # Socket.IO init + JWT auth middleware
│   └── server.js        # Entry point, middleware stack, error handlers
└── frontend/
    └── src/
        ├── components/  # Layout (responsive shell + sidebar), Avatar, PrivateRoute
        ├── context/     # AuthContext (global auth state + axios interceptor)
        └── pages/       # Dashboard, Projects, Tasks, Messages, Settings, Reports, Login, Register
```

### Data Flow

- All API calls go through Axios with a Bearer token set in `axios.defaults.headers`
- A global 401 interceptor in `AuthContext` auto-logs out on expired tokens
- Messages use Socket.IO rooms (one per user ID) for real-time delivery to all participants
- The CRA dev proxy forwards `/api/*` requests to the backend automatically
- Project progress is computed from linked task statuses (never stored manually)
- Avatar images are served as static files via relative URLs through the CRA proxy (avoids CORS/CORP issues)

### Permission Model

- `projectAccessFilter(userId)` — MongoDB query filter for projects the user owns or is a member of
- `canAccessProject(project, userId)` — Checks if user is owner or member
- `isProjectOwner(project, userId)` — Owner-only check for destructive operations
- Used consistently across all routes: projects, tasks, dashboard, reports, settings (account deletion)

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
```

---

## Environment Variables

### Backend — `backend/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGO_URI` | Yes | MongoDB connection string (Atlas or local) |
| `JWT_SECRET` | Yes | Long random string — minimum 32 characters |
| `CLIENT_ORIGIN` | Yes | Frontend URL for CORS and email CTA links (e.g. `http://localhost:3000`) |
| `PORT` | No | Server port — defaults to `5000` |
| `SMTP_HOST` | No | SMTP server hostname (e.g. `smtp.gmail.com`) |
| `SMTP_PORT` | No | SMTP port (e.g. `587` for TLS, `465` for SSL) |
| `SMTP_USER` | No | SMTP username/email |
| `SMTP_PASS` | No | SMTP password or app password |
| `SMTP_FROM` | No | Sender address (e.g. `ProjectHub <noreply@example.com>`) |

Email features are automatically disabled if SMTP variables are not set. The app works fully without them.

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

## API Overview

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login, returns JWT |

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/projects` | List accessible projects (owned + member) |
| POST | `/api/projects` | Create project |
| PUT | `/api/projects/:id` | Update project (owner only) |
| DELETE | `/api/projects/:id` | Delete project with cascade (owner only) |
| POST | `/api/projects/:id/members` | Add member by email (owner only) |
| DELETE | `/api/projects/:id/members/:userId` | Remove member (owner only) |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks` | List own tasks + tasks in member projects |
| POST | `/api/tasks` | Create task (validates project access) |
| PUT | `/api/tasks/:id` | Update task (owner or project member) |
| DELETE | `/api/tasks/:id` | Delete task (owner or project member) |

### Messages
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/messages/conversations` | List all conversations (direct + group) |
| GET | `/api/messages/conversations/:id` | Get messages in conversation |
| POST | `/api/messages/conversations` | Find or create direct conversation |
| POST | `/api/messages/conversations/group` | Create group conversation |
| POST | `/api/messages/conversations/:id/messages` | Send message |
| PATCH | `/api/messages/conversations/:id/read` | Mark as read |

### Dashboard and Reports
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/summary` | Dashboard stats and activity feed |
| GET | `/api/reports/summary` | Analytics: breakdowns, trends, completion rate |

### Settings
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/settings/profile` | Get profile |
| PUT | `/api/settings/profile` | Update name/email |
| PUT | `/api/settings/password` | Change password |
| GET | `/api/settings/notifications` | Get notification preferences |
| PUT | `/api/settings/notifications` | Update notification preferences |
| POST | `/api/settings/avatar` | Upload avatar |
| DELETE | `/api/settings/avatar` | Remove avatar |
| DELETE | `/api/settings/account` | Delete account with full cascade |

---

## Security

### Authentication
- Passwords are hashed with bcryptjs (cost factor 10). Plaintext passwords are never stored.
- JWTs contain only the user ID — no sensitive data in the token payload.
- The auth middleware fetches fresh user data from the database on every request, so deleted accounts and profile changes are reflected immediately.
- In production, the server refuses to start if `JWT_SECRET` is missing, too short, or matches a known weak default.

### Rate Limiting
- Auth routes (`/api/auth`): 15 requests per 15 minutes per IP
- Sensitive operations (password change, account deletion): 10 requests per 15 minutes

### Avatar Uploads
- Accepted formats: JPG, JPEG, PNG, WebP only
- Maximum file size: 2 MB
- Both MIME type and file extension are validated server-side
- Filenames include timestamps to prevent browser cache issues
- Old avatar files are cleaned up automatically on upload, removal, or account deletion

### Account Deletion Cascade
Requires current password. Permanently deletes:
1. User removed from member lists of other users' projects
2. User removed from group conversations (group deleted if fewer than 2 participants remain)
3. All direct conversations and their messages deleted
4. All owned projects deleted (with linked group chat cleanup)
5. Other users' tasks in owned projects are unlinked (not deleted)
6. All owned tasks deleted
7. Avatar files removed from disk
8. User account deleted

### Input Validation
- Name: 1-100 characters, trimmed
- Email: max 254 characters, regex validated, lowercased, uniqueness enforced
- Password: minimum 6 characters on registration and change
- All text inputs trimmed; ObjectIDs validated before database queries

### CORS and Headers
- CORS configured with explicit `CLIENT_ORIGIN` — not a wildcard
- Helmet middleware for security headers
- Static file serving with dotfile access denied

---

## Known Limitations

- **Browser push notifications** — Not implemented; unread counts update via Socket.IO in real time while the app is open
- **Typing indicators** — Not implemented in the Messages UI
- **Online/offline presence** — User online status is not tracked or displayed
- **Message pagination** — The database layer supports pagination, but the UI loads recent messages without a "load more" control
- **Email verification** — No email verification on registration
- **Session revocation** — JWTs remain valid until expiry (7 days) unless the account is deleted

---

## Deployment Notes

- **Backend** — Deploy to Railway, Render, Fly.io, or any Node.js host. Set all `backend/.env` variables as environment variables in your hosting dashboard.
- **Frontend** — Run `npm run build` inside `frontend/`, then deploy the `build/` folder to Netlify, Vercel, or any static host.
- **Socket.IO** — Ensure your backend host supports persistent WebSocket connections.
- **CORS** — Update `CLIENT_ORIGIN` to your production frontend URL.
- **MongoDB** — Add your production server's IP to the MongoDB Atlas IP allowlist.
- **Email** — Configure SMTP variables for notifications. Gmail with App Passwords works for low volume; consider a transactional email service (SendGrid, Postmark) for production.
- **Uploads** — `backend/uploads/avatars/` must be writable. On ephemeral hosts, uploaded files are lost on redeploy — consider external storage (S3, Cloudinary) for production.
- **`CLIENT_ORIGIN`** — Used for both CORS policy and email CTA button links. Must match your production frontend domain exactly.

---

## License

MIT
