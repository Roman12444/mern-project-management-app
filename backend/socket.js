const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
      credentials: true,
    },
  });

  // Authenticate every socket connection using the same JWT the REST API uses
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token)
      return next(new Error('Authentication error: no token provided'));

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      next();
    } catch {
      next(new Error('Authentication error: invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    // Each user joins a private room named after their MongoDB _id.
    // Controllers emit to these rooms to reach the right users.
    socket.join(socket.userId);

    socket.on('disconnect', () => {
      // Socket.IO removes the socket from all rooms automatically on disconnect.
    });
  });

  return io;
}

module.exports = initSocket;
