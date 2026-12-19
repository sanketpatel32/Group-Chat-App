# Group Chat

A small Express and MySQL app for group conversations. The dashboard polls the selected group every five seconds. Messages are limited to 255 characters.

## Local setup

1. Install Node.js 24 and MySQL. Create an empty database named **groupChat** and a local user with permission to create tables and read and write records in that database.
2. Run `npm ci` from the project root. The bcrypt package needs its native binary.
3. Create a local `.env` using the example below. Fill in the database credentials and use a unique random signing secret. Never commit this file.
4. Run `npm start` and open [the app](http://localhost:3000). Startup creates missing tables. Use `npm run dev` for automatic restarts. The pages load Axios from jsDelivr.

```dotenv
DB_HOST=localhost
DB_NAME=groupChat
DB_USER=chat
DB_PASSWORD=
JWT_SECRET=
PORT=3000
```

## Try a conversation

Create two accounts in separate browser profiles. Create a group with the first account, search for the second by email and add it. Refresh the second dashboard to load the new group. Both accounts can send messages. Only administrators can invite, promote or remove another member.

## Checks and limits

Run `npm test` without starting MySQL. The tests use loopback HTTP, signed test sessions and stubbed database calls. They cover registration, login, group access and creation. They do not exercise MySQL constraints or browser interaction.

Use disposable accounts for local development. Signed-in users can search the account directory and see matching names and email addresses. Sessions last one hour. The dashboard uses local storage and reloads full message history. Review directory privacy, session storage and request limits before public hosting.
