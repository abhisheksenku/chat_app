// ================== 1. IMPORTS ==================
require("dotenv").config();
const express = require("express");
const path = require("path");
const http = require('http');
const { Server } = require("socket.io"); // Using the correct, modern import
const cookieParser = require("cookie-parser");

// Custom files
const database = require("./utilities/sql");
const models = require("./models/association"); // Ensure this path is correct
const userAuthenticate = require('./middleware/auth');
const { authenticateSocket } = require('./middleware/socketMiddleware');
const initializeSocket = require('./socket/socketHandler');
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const contactRoutes = require("./routes/contactRoutes");
const chatRoutes = require('./routes/chatRoutes');
const groupRoutes = require('./routes/groupRoutes');

// ================== 2. INITIALIZATION ==================
const app = express();
const server = http.createServer(app);
const io = new Server(server); // Using the correct, modern initialization
app.set('io', io);
const port = process.env.PORT || 4000;

// ================== 3. EXPRESS MIDDLEWARE ==================
app.use(cookieParser());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ================== 4. EXPRESS ROUTES ==================
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/chat", chatRoutes);
app.use('/api/group', groupRoutes);

// HTML serving routes
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "page.html"));
});
app.get("/signup", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "signup.html"));
});
app.get("/login", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "login.html"));
});
app.get("/chat", userAuthenticate.authenticate, (req, res) => {
    res.sendFile(path.join(__dirname, "views", "chat.html"));
});
app.get("/forgot-password", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "forgotPassword.html"));
});
app.get('/reset-password/:token', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'reset-password.html'));
});

// ================== 5. SOCKET.IO LOGIC ==================

io.use(authenticateSocket);
initializeSocket(io);
io.on('connection', (socket) => {
    console.log('A user connected with socket ID:', socket.id);

    socket.on('disconnect', () => {
        console.log(' User disconnected with socket ID:', socket.id);
    });
});

// ================== 6. SERVER STARTUP ==================
(async () => {
    try {
        await database.sync({ force: false });
        // We call server.listen() to start both Express and Socket.IO
        server.listen(port, () => {
            console.log(`🔌 Server with WebSocket support running on port ${port}`);
        });
    } catch (error) {
        console.error("Unable to connect to the database:", error);
    }
})();