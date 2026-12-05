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

## Game metadata

The catalog and game details share the typed records in `ui/src/games.ts`. Each record links to its data source. Publication years describe the original releases, and complexity tiers are Boardom labels.

The project registers the `boardgames` MCP server in `.codex/config.toml`. Pipeworx currently returns `Unknown pack "boardgames"` for that endpoint. The app reads the checked-in records so the catalog and game details are available independently of the MCP service.
