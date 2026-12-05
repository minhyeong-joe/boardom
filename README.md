# Boardom

Boardom is a web app for friends to browse board games, create or join rooms, and play together online. The first planned integration is Vale of Eternity. New games will share accounts, a catalog, and rooms while owning their rules, state, and player interface.

## Project layout

- `ui/` contains the React and TypeScript app, including sign-in and the game catalog.
- `backend/` contains the Express server and account APIs.
- `shared/` is reserved for contracts used by both packages.

## Local development

Use Node.js 22.12 or later in the 22.x series, or Node.js 24 or later, with npm. The starter runs with the default settings.

From the repository root, start the backend in one terminal.

```sh
cd backend
npm ci
npm run dev
```

From the repository root, start the UI in a second terminal.

```sh
cd ui
npm ci
npm run dev
```
