const express = require('express');
const { groupAccess } = require('../middlewares/groupAccess');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const chatController = require('../controllers/chatController');

router.use(authMiddleware);
router.post('/send', groupAccess('body'), chatController.receiveChat);
router.get('/getAll', groupAccess('query'), chatController.getChat);
router.get('/getNew', groupAccess('query'), chatController.getNewChats);

module.exports = router;
