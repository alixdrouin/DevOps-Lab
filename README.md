# StudyMatch

Peer tutoring web app: tutors publish study sessions, students register for them.

## Project structure

```
backend/    Node.js + Express API (MVC with Mongoose, MongoDB Atlas)
frontend/   React app (Vite)
postman/    Postman collections
.github/    CI: lint + tests for the backend, lint + build for the frontend
```

## Run the backend

```bash
cd backend
npm ci
npm run dev          # http://localhost:3000
npm test             # tests (uses the local test database)
```

`backend/.env` (not on GitHub):

```
MONGODB_URI=<MongoDB Atlas address>/studymatch
JWT_SECRET=<secret>
```

`backend/.env.test` (not on GitHub, see `backend/.env.test.example`):

```
MONGODB_URI=mongodb://127.0.0.1:27017/studymatch_test
JWT_SECRET=<test secret>
```

## Run the frontend

```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173 (calls the API on port 3000)
```
