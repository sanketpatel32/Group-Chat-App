const membership = require('../models/groupUserModel');

function validId(value) {
    return (typeof value === 'number' || typeof value === 'string')
        && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

function groupAccess(source, admin = false) {
    return async (req, res, next) => {
        const groupId = req[source]?.groupId;
        if (!validId(groupId)) {
            return res.status(400).json({ error: 'Invalid group ID' });
        }

        const member = await membership.findOne({
            where: { groupId: Number(groupId), userId: req.user.userId },
        });
        if (!member || (admin && !member.isAdmin)) {
            return res.status(403).json({ error: 'Group access denied' });
        }
        req.membership = member;
        next();
    };
}

module.exports = { groupAccess, validId };
