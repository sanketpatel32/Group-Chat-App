const groupModel = require("../models/groupModel");
const userModel = require("../models/userModel"); // Import the user model
const groupUserModel = require("../models/groupUserModel"); // Import the group user model
const { validId } = require('../middlewares/groupAccess');

const createGroup = async (req, res) => {
    const name = req.body?.name;
    if (typeof name !== 'string' || !name.trim() || name.length > 255) {
        return res.status(400).json({ error: 'Invalid group name' });
    }
    try {
        const group = await groupModel.sequelize.transaction(async transaction => {
            const created = await groupModel.create({ name: name.trim() }, { transaction });
            await groupUserModel.create({
                userId: req.user.userId, groupId: created.id, isAdmin: true,
            }, { transaction });
            return created;
        });
        res.status(201).json({ status: "Group created", group });
    }
    catch (error) {
        console.error("Error creating group:", error);
        res.status(500).json({ error: "Internal server error" });
    }
}

const getGroups = async (req, res) => {
    const userId = req.user.userId; // Get the user ID from the token
    try {
        const groups = await groupModel.findAll({
            include: [
                {
                    model: groupUserModel,
                    where: { userId },
                    attributes: [], // Exclude userId from the result
                },
            ],
        });
        res.status(200).json({ status: "Success", groups });
    }
    catch (error) {
        console.error("Error fetching groups:", error);
        res.status(500).json({ error: "Internal server error" });
    }
}

const addUserToGroup = async (req, res) => {
    const { groupId, email } = req.body; // Get groupId and email from the request body

    try {
        if (typeof email !== 'string' || !email.trim()) {
            return res.status(400).json({ error: 'Email required' });
        }
        const user = await userModel.findOne({ where: { email } });

        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        // Check if the user is already in the group
        const existingMembership = await groupUserModel.findOne({
            where: { groupId, userId: user.id },
        });

        if (existingMembership) {
            return res.status(400).json({ error: "User is already in the group" });
        }

        // Add the user to the group
        await groupUserModel.create({ groupId, userId: user.id });

        res.status(200).json({ status: "User added to group successfully" });
    } catch (error) {
        console.error("Error adding user to group:", error);
        res.status(500).json({ error: "Internal server error" });
    }
};

const getGroupUsers = async (req, res) => {
    const { groupId } = req.params; // Get groupId from the request parameters

    try {
        // Fetch users in the group along with their role (isAdmin)
        const users = await groupUserModel.findAll({
            where: { groupId },
            attributes: ['userId', 'isAdmin'], // Fetch userId and isAdmin from groupUserModel
        });

        // Fetch user details for each userId
        const userDetails = await Promise.all(
            users.map(async (groupUser) => {
                const user = await userModel.findOne({
                    where: { id: groupUser.userId },
                    attributes: ['id', 'name', 'email'], // Fetch user details
                });
                return {
                    ...user.dataValues,
                    isAdmin: groupUser.isAdmin, // Add isAdmin to the response
                };
            })
        );

        res.status(200).json({ status: "Success", users: userDetails, currentUserId: req.user.userId, isAdmin: req.membership.isAdmin });
    } catch (error) {
        console.error("Error fetching group users:", error);
        res.status(500).json({ error: "Internal server error" });
    }
};

const removeUserFromGroup = async (req, res) => {
    const { groupId, userId } = req.body; // Get groupId and userId from the request body
    if (!validId(userId) || Number(userId) === req.user.userId) {
        return res.status(400).json({ error: 'Select another group member' });
    }

    try {
        const userMembership = await groupUserModel.findOne({
            where: { groupId, userId },
        });

        if (!userMembership) {
            return res.status(404).json({ error: "User not found in the group." });
        }

        // Remove the user from the group
        await userMembership.destroy();

        res.status(200).json({ status: "User removed from group successfully." });
    } catch (error) {
        console.error("Error removing user from group:", error);
        res.status(500).json({ error: "Internal server error" });
    }
};

const makeAdmin = async (req, res) => {
    const { groupId, userId } = req.body; // Get groupId and userId from the request body
    if (!validId(userId) || Number(userId) === req.user.userId) {
        return res.status(400).json({ error: 'Select another group member' });
    }

    try {
        const userMembership = await groupUserModel.findOne({
            where: { groupId, userId },
        });

        if (!userMembership) {
            return res.status(404).json({ error: "User not found in the group." });
        }

        userMembership.isAdmin = true;
        await userMembership.save();

        res.status(200).json({ status: "User promoted to admin successfully." });
    } catch (error) {
        console.error("Error promoting user to admin:", error);
        res.status(500).json({ error: "Internal server error" });
    }
};

const isAdmin = (req, res) => res.json({ isAdmin: req.membership.isAdmin });

module.exports = { createGroup, getGroups, addUserToGroup,getGroupUsers,removeUserFromGroup,makeAdmin,isAdmin};