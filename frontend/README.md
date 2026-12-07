# CampusPulse frontend

React + Vite frontend for the CampusPulse event portal. The app talks only to `https://campus-1-dfu0.onrender.com` by default. To use another deployment, set `VITE_API_BASE_URL` in a local `.env` file (see `.env.example`).

## Run locally

```sh
npm install
npm run dev
```

## Deploy to Vercel

1. Import this repository in Vercel and set **Root Directory** to `frontend`.
2. Select the **Vite** framework preset. Vercel will use `npm install`, `npm run build`, and the `dist` output directory from `vercel.json`.
3. Deploy. `VITE_API_BASE_URL` defaults to the Render backend, so no environment variable is needed unless you want to override it.

The project targets Node.js 24.x. Vercel must be able to make browser requests to the Render API; API CORS settings are managed by that backend.

## Current API bindings

These paths were referenced by the available design HTML files. The requested `screenshots/api.png` file was not present in the workspace, so this list still needs to be checked against that screenshot before it can be called complete.

- `GET /api/events`
- `GET /api/events/{id}`
- `GET /api/events/{id}/registrations`
- `GET /api/me/registrations?user_id={id}` (the selected demo user ID is passed as a query parameter)
- `POST /api/registrations` with `{ "user_id": "…", "event_id": "…" }`

No authentication or authorization flow is implemented. The user and role menus only select a demo identity for the views. Event creation is shown in the organizer interface, but is not submitted because no create-event endpoint was present in the available endpoint references.
