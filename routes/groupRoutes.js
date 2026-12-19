const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const groupController = require('../controllers/groupController');

const { groupAccess } = require('../middlewares/groupAccess');
const admin = groupAccess('body', true);
const member = groupAccess('params');

router.use(authMiddleware);
router.post('/create', groupController.createGroup);
router.get('/getGroups', groupController.getGroups);
router.post('/addUser', admin, groupController.addUserToGroup);
router.get('/getGroupUsers/:groupId', member, groupController.getGroupUsers);
router.post('/makeAdmin', admin, groupController.makeAdmin);
router.post('/removeUser', admin, groupController.removeUserFromGroup);
router.get('/isAdmin/:groupId', member, groupController.isAdmin);

module.exports = router;
