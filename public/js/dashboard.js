const baseurl = "/api";
const token = localStorage.getItem("token");
let selectedGroupId = null; // Track the currently selected group

function userLabel(user) {
    const label = document.createElement("span");
    label.textContent = user.name + " (" + user.email + ")";
    return label;
}

function actionButton(text, className, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.className = className;
    button.addEventListener("click", event => {
        event.stopPropagation();
        action();
    });
    return button;
}

// Function to handle sending a chat message
const submitChatHandler = async (event) => {
    event.preventDefault();

    const message = document.getElementById("message").value.trim();

    if (!message) {
        alert("Message cannot be empty!");
        return;
    }

    if (!selectedGroupId) {
        alert("Please select a group to send a message!");
        return;
    }

    try {
        await axios.post(
            `${baseurl}/chat/send`,
            { message, groupId: selectedGroupId },
            { headers: { Authorization: `Bearer ${token}` } }
        );

        document.getElementById("message").value = ""; // Clear input
        await getChatHandler(selectedGroupId); // Refresh chats
    } catch (error) {
        console.error("Error sending message:", error);
        alert("Failed to send message. Please try again.");
    }
};

// Function to fetch and display chats for a group
const getChatHandler = async (groupId) => {
    try {
        const response = await axios.get(`${baseurl}/chat/getAll`, {
            params: { groupId },
            headers: { Authorization: `Bearer ${token}` },
        });

        if (groupId !== selectedGroupId) return;
        const chats = response.data.chats;
        const currentUserId = response.data.currentUserId;

        const chatList = document.getElementById("allChat");
        chatList.replaceChildren();

        chats.forEach((chat) => {
            const li = document.createElement("li");
            li.textContent = `${chat.user.name}: ${chat.message}`;
            li.classList.add(chat.user.id === currentUserId ? "my-message" : "other-message");
            chatList.appendChild(li);
        });

        chatList.scrollTop = chatList.scrollHeight; // Scroll to the bottom
    } catch (error) {
        if (groupId !== selectedGroupId) return;
        if ([401, 403].includes(error.response?.status)) {
            selectedGroupId = null;
            document.getElementById("allChat").replaceChildren();
            document.querySelectorAll(".member-list").forEach(list => list.replaceChildren());
            await fetchGroups();
            return;
        }
        console.error("Error fetching chats:", error);
        alert("Failed to load chats. Please try again.");
    }
};

// Function to handle adding a new group
const addGroupHandler = async (event) => {
    event.preventDefault();

    const groupName = document.getElementById("groupName").value.trim();

    if (!groupName) {
        alert("Group name cannot be empty!");
        return;
    }

    try {
        const response = await axios.post(
            `${baseurl}/groups/create`,
            { name: groupName },
            { headers: { Authorization: `Bearer ${token}` } }
        );

        alert("Group created successfully"); // Show success message
        document.getElementById("groupName").value = ""; // Clear the input field
        await fetchGroups(); // Refresh the group list
    } catch (error) {
        console.error("Error creating group:", error);
        alert("Failed to create group. Please try again.");
    }
};

// Function to search for users
const searchUsersHandler = async (event) => {
    event.preventDefault();

    const query = document.getElementById("searchQuery").value.trim();

    if (!query) {
        alert("Search query cannot be empty!");
        return;
    }

    try {
        const response = await axios.get(`${baseurl}/user/search`, {
            params: { query },
            headers: { Authorization: `Bearer ${token}` },
        });

        const users = response.data.users;
        const searchResults = document.getElementById("searchResults");
        searchResults.replaceChildren();

        if (users.length === 0) {
            searchResults.textContent = "No users found.";
            return;
        }

        users.forEach((user) => {
            const userItem = document.createElement("div");
            userItem.classList.add("user-item");
            userItem.append(userLabel(user), actionButton("Add", "", () => addUserToGroup(user.email)));
            searchResults.appendChild(userItem);
        });
    } catch (error) {
        console.error("Error searching for users:", error);
        alert("Failed to search for users. Please try again.");
    }
};

// Function to add a user to the group
const addUserToGroup = async (email) => {
    if (!selectedGroupId) {
        alert("Please select a group to add a user!");
        return;
    }

    try {
        const response = await axios.post(
            `${baseurl}/groups/addUser`,
            { groupId: selectedGroupId, email },
            { headers: { Authorization: `Bearer ${token}` } }
        );

        alert(response.data.status); // Show success message
        await getGroupMembers(selectedGroupId); // Refresh group members
    } catch (error) {
        console.error("Error adding user to group:", error);
        alert(error.response?.data?.error || "Failed to add user. Please try again.");
    }
};
// Function to fetch and display groups in the sidebar
const fetchGroups = async () => {
    try {
        const response = await axios.get(`${baseurl}/groups/getGroups`, {
            headers: { Authorization: `Bearer ${token}` },
        });

        const groups = response.data.groups;
        const groupList = document.getElementById("groupList");
        groupList.replaceChildren();
        selectedGroupId = null;
        document.getElementById("allChat").replaceChildren();

        if (groups.length === 0) {
            return;
        }

        groups.forEach((group, index) => {
            const li = document.createElement("li");
            li.classList.add("group-item");
            const name = document.createElement("span");
            name.textContent = group.name;
            const members = document.createElement("ul");
            members.id = "group-" + group.id + "-members";
            members.className = "member-list";
            li.append(name, members);
            li.onclick = () => selectGroup(group.id, li);
            groupList.appendChild(li);

            // Automatically select the first group
            if (index === 0) {
                selectGroup(group.id, li);
            }
        });
    } catch (error) {
        if ([401, 403].includes(error.response?.status)) {
            localStorage.removeItem("token");
            window.location.replace("/api/user/login");
            return;
        }
        console.error("Error fetching groups:", error);
        alert("Failed to load groups. Please try again.");
    }
};

// Function to handle group selection
const selectGroup = async (groupId, groupElement) => {
    if (selectedGroupId === groupId) return;

    selectedGroupId = groupId;
    document.getElementById("allChat").replaceChildren();
    document.querySelectorAll(".member-list").forEach(list => list.replaceChildren());

    const groupItems = document.querySelectorAll(".group-item");
    groupItems.forEach((item) => item.classList.remove("selected-group"));
    groupElement.classList.add("selected-group");

    await getGroupMembers(groupId); // Fetch and display group members
    await getChatHandler(groupId); // Fetch and display chats
};

// Function to fetch and display group members

const getGroupMembers = async (groupId) => {
    try {
        const response = await axios.get(`${baseurl}/groups/getGroupUsers/${groupId}`, {
            headers: { Authorization: `Bearer ${token}` },
        });

        if (groupId !== selectedGroupId) return;
        const { users: members, currentUserId, isAdmin } = response.data;
        const memberList = document.getElementById(`group-${groupId}-members`);
        memberList.replaceChildren();

        // Filter out the current user
        const filteredMembers = members.filter((member) => member.id !== currentUserId);

        // Display the filtered members
        filteredMembers.forEach((member) => {
            const memberItem = document.createElement("li");
            memberItem.classList.add("member-item");
            memberItem.append(userLabel(member));
            if (isAdmin) {
                memberItem.append(actionButton("Remove", "remove-btn", () => removeUserFromGroup(member.id)));
                if (!member.isAdmin) {
                    memberItem.append(actionButton("Promote", "promote-btn", () => promoteToAdmin(member.id)));
                }
            }
            memberList.appendChild(memberItem);
        });
    } catch (error) {
        console.error("Error fetching group members:", error);
        alert("Failed to load group members. Please try again.");
    }
};
// Function to remove a user from the group
const removeUserFromGroup = async (userId) => {
    try {
        const response = await axios.post(
            `${baseurl}/groups/removeUser`,
            { groupId: selectedGroupId, userId },
            { headers: { Authorization: `Bearer ${token}` } }
        );

        alert(response.data.status); // Show success message
        await getGroupMembers(selectedGroupId); // Refresh group members
    } catch (error) {
        console.error("Error removing user from group:", error);
        alert("Failed to remove user. Please try again.");
    }
};

// Function to promote a user to admin
const promoteToAdmin = async (userId) => {
    try {
        const response = await axios.post(
            `${baseurl}/groups/makeAdmin`,
            { groupId: selectedGroupId, userId },
            { headers: { Authorization: `Bearer ${token}` } }
        );

        alert(response.data.status); // Show success message
        await getGroupMembers(selectedGroupId); // Refresh group members
    } catch (error) {
        console.error("Error promoting user to admin:", error);
        alert("Failed to promote user. Please try again.");
    }
};

// Initialize the dashboard
document.addEventListener("DOMContentLoaded", () => {
    fetchGroups();

    // Periodically fetch chats for the selected group
    setInterval(() => {
        if (selectedGroupId) {
            getChatHandler(selectedGroupId); // Pass the selected group ID
        }
    }, 5000);
});