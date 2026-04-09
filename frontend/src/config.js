/**
 * Shared runtime config derived from environment variables.
 *
 * Local dev:   REACT_APP_API_URL is not set — CRA proxy handles /api/* requests.
 * Production:  REACT_APP_API_URL = "https://your-backend.onrender.com/api"
 */

const RAW_API_URL = process.env.REACT_APP_API_URL || '';

// Backend origin without the /api suffix.
// Used for axios baseURL, avatar URLs, and socket connections.
export const BACKEND_ORIGIN = RAW_API_URL.replace(/\/api\/?$/, '');

// Socket.IO connects directly to the backend origin.
// Falls back to REACT_APP_SOCKET_URL for manual override if needed.
export const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || BACKEND_ORIGIN || 'http://localhost:5000';
