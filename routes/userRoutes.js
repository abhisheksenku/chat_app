const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
const userAuthenticate = require('../middleware/auth');
router.get('/profile/me', userAuthenticate.authenticate,userController.getProfile);
router.put('/profile/update/me',userAuthenticate.authenticate,userController.updateProfile)
router.post(
  "/profile/update-password/me",
  userAuthenticate.authenticate,
  userController.updatePassword
);
router.delete(
  "/profile/delete/me",
  userAuthenticate.authenticate,
  userController.deleteAccount
);



module.exports = router;