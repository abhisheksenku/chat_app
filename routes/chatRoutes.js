const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const userAuthenticate = require("../middleware/auth");

// GET /api/chat/fetch/:userId - Fetch chat history.
router.get('/fetch/:userId', userAuthenticate.authenticate, chatController.getConversation);

// POST /api/chat/add - Send a NEW TEXT message.
router.post('/add', userAuthenticate.authenticate, chatController.sendMessage);

// POST /api/chat/add-file - Send a NEW FILE/IMAGE message. (Ignored for now)
// router.post('/add-file', userAuthenticate.authenticate, upload.single('file'), chatController.sendFile);

// PUT /api/chat/edit/:messageId - Edit an existing message.
router.put('/edit/:messageId', userAuthenticate.authenticate, chatController.editMessage);

// DELETE /api/chat/delete/:messageId - Delete a message.
router.delete('/delete/:messageId', userAuthenticate.authenticate, chatController.deleteMessage);
// In chatRoutes.js

// POST /api/chat/react/:messageId - Add a reaction to a message
router.post('/react/:messageId', userAuthenticate.authenticate, chatController.reactToMessage);

// DELETE /api/chat/react/:messageId - Remove a reaction from a message
router.delete('/react/:messageId', userAuthenticate.authenticate, chatController.removeReaction);


module.exports = router;