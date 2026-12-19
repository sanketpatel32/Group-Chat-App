const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'offline-test-only';
const routes = require('./routes/indexRoutes');
const memberships = require('./models/groupUserModel');
const chats = require('./models/chatModel');
const users = require('./models/userModel');

let server;
before(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api', routes);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
});
after(() => server.close());

function request(path, userId, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (userId) headers.Authorization = 'Bearer ' + jwt.sign({ userId }, process.env.JWT_SECRET);
    return fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
        method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body),
    });
}

const read = ['chat/getAll?groupId=2', 'chat/getNew?groupId=2', 'groups/getGroupUsers/2', 'groups/isAdmin/2'];
const admin = ['groups/addUser', 'groups/removeUser', 'groups/makeAdmin'];
const message = { groupId: 2, message: 'hello' };

test('all group reads and user search require sign-in', async () => {
    for (const path of [...read, 'user/search?query=Lee']) {
        assert.equal((await request(path)).status, 401);
    }
});

test('non-members cannot read or send even with a valid login', async t => {
    const check = t.mock.method(memberships, 'findOne', async ({ where }) => {
        assert.deepEqual(where, { groupId: 2, userId: 7 });
        return null;
    });
    for (const path of read) assert.equal((await request(path, 7)).status, 403);
    assert.equal((await request('chat/send', 7, message)).status, 403);
    assert.equal(check.mock.callCount(), 5);
});

test('rejects missing and ambiguous group IDs before a database call', async t => {
    const check = t.mock.method(memberships, 'findOne', async () => null);
    assert.equal((await request('chat/getAll', 7)).status, 400);
    assert.equal((await request('chat/getAll?groupId=2&groupId=3', 7)).status, 400);
    assert.equal((await request('chat/send', 7, { groupId: [2] })).status, 400);
    assert.equal(check.mock.callCount(), 0);
});

test('members can read and post as themselves, but cannot change membership', async t => {
    t.mock.method(memberships, 'findOne', async () => ({ isAdmin: false }));
    t.mock.method(chats, 'findAll', async () => []);
    t.mock.method(chats, 'create', async row => row);
    const history = await request(read[0], 7);
    assert.equal((await history.json()).currentUserId, 7);
    const sent = await request('chat/send', 7, { ...message, userId: 8 });
    assert.deepEqual((await sent.json()).chat, { ...message, userId: 7 });
    assert.equal((await request('chat/send', 7, { ...message, message: ' ' })).status, 400);
    for (const path of admin) assert.equal((await request(path, 7, { groupId: 2, userId: 8 })).status, 403);
});

test('admins can invite another user but cannot remove themselves', async t => {
    t.mock.method(memberships, 'findOne', async ({ where }) => where.userId === 7 ? { isAdmin: true } : null);
    t.mock.method(users, 'findOne', async () => ({ id: 8 }));
    const create = t.mock.method(memberships, 'create', async () => {});
    assert.equal((await request('groups/addUser', 7, { groupId: 2, email: 'lee@example.test' })).status, 200);
    assert.deepEqual(create.mock.calls[0].arguments[0], { groupId: 2, userId: 8 });
    assert.equal((await request('groups/removeUser', 7, { groupId: 2, userId: '7' })).status, 400);
});

test('creating the group and its owner uses one transaction', async t => {
    const groups = require('./models/groupModel');
    const tx = {};
    t.mock.method(groups.sequelize, 'transaction', callback => callback(tx));
    const create = t.mock.method(groups, 'create', async () => ({ id: 3 }));
    const join = t.mock.method(memberships, 'create', async () => {});
    const response = await request('groups/create', 7, { name: ' Team ' });
    assert.equal(response.status, 201);
    assert.deepEqual(create.mock.calls[0].arguments[0], { name: 'Team' });
    assert.equal(create.mock.calls[0].arguments[1].transaction, tx);
    assert.deepEqual(join.mock.calls[0].arguments[0], { userId: 7, groupId: 3, isAdmin: true });
    assert.equal(join.mock.calls[0].arguments[1].transaction, tx);
});

test('sign-up and login use a hashed password and return a session for the saved user', async t => {
    let account;
    t.mock.method(users, 'findOne', async () => account);
    t.mock.method(users, 'create', async values => (account = { id: 7, ...values }));
    const fields = { name: 'Lee', email: 'lee@example.test', phoneNumber: '0000000', password: 'offline-fixture' };
    const signup = await request('user/signup', null, fields);
    assert.equal(signup.status, 201);
    assert.notEqual(account.password, fields.password);
    const login = await request('user/login', null, fields);
    assert.equal(login.status, 200);
    assert.equal(jwt.verify((await login.json()).token, process.env.JWT_SECRET).userId, 7);
});
