# KrishiAI

KrishiAI is a full-stack agriculture platform with separate farmer and
wholesaler portals, backed by an Express API and MongoDB.

## Repository layout

- `backend/` - Express API, authentication, marketplace, community, and
  agriculture intelligence routes.
- `frontend/farmer-portal/` - Farmer-facing React application.
- `frontend/wholesaler-portal/` - Wholesaler-facing React application.

## Prerequisites

- Node.js and npm
- MongoDB running locally, or a MongoDB connection string

## Local setup

Create environment files from the examples before starting each app:

```sh
cp backend/.env.example backend/.env
cp frontend/farmer-portal/.env.example frontend/farmer-portal/.env
cp frontend/wholesaler-portal/.env.example frontend/wholesaler-portal/.env
```

On Windows PowerShell, use:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/farmer-portal/.env.example frontend/farmer-portal/.env
Copy-Item frontend/wholesaler-portal/.env.example frontend/wholesaler-portal/.env
```

Update `MONGO_URI` if MongoDB is not running on the local default, and replace
the backend `JWT_SECRET` placeholder. Keep `.env` files private; do not commit
them.

Install and run the backend:

```sh
cd backend
npm ci
npm start
```

The backend listens on `http://localhost:5000` by default. Its health endpoint
is `http://localhost:5000/health`.

Install the frontend dependencies once:

```sh
cd frontend/farmer-portal
npm ci
```

```sh
cd frontend/wholesaler-portal
npm ci
```

Start both portals from the `frontend` directory:

```sh
cd frontend
npm run dev
```

The farmer portal is available at `http://localhost:5173`, and the wholesaler
portal is available at `http://localhost:5173/wholesaler-portal`.

Both frontends read `REACT_APP_BACKEND_APP_URL`. The farmer portal also reads
`REACT_APP_OPENROUTER_API`.

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `MONGO_URI` | Yes in production | MongoDB connection string. Locally defaults to `mongodb://127.0.0.1:27017/krishiai`. |
| `JWT_SECRET` | Yes in production | Secret used to sign and verify authentication tokens. |
| `BACKEND_API_KEY` | No | If set, API requests must include the matching `x-api-key` header. |
| `PORT` | No | HTTP port; defaults to `5000` locally and is supplied by Render in deployment. |
| `NODE_ENV` | No | Set to `production` for production deployments. |

### Frontends (`.env`)

| Variable | App | Description |
| --- | --- | --- |
| `REACT_APP_BACKEND_APP_URL` | Both | Base URL of the backend API, e.g. `http://localhost:5000`. |
| `REACT_APP_BACKEND_API_KEY` | Both | Must match backend `BACKEND_API_KEY` when that setting is enabled. |
| `REACT_APP_OPENROUTER_API` | Farmer portal | OpenRouter API key used by the farmer portal. |

React `REACT_APP_*` values are included in the browser build. Do not put
credentials in these variables unless they are intended to be public.

## Deployment

To deploy the backend manually on Render, create a **Web Service** from this
repository and configure:

- **Root Directory:** `backend`
- **Runtime:** Node
- **Build Command:** `npm ci`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`
- **Environment Variables:** set `NODE_ENV` to `production`, provide
  `MONGO_URI`, and set `JWT_SECRET` to a long, random value. `BACKEND_API_KEY`
  is optional.

Render supplies `PORT` to the service. Set `REACT_APP_BACKEND_APP_URL` to the
deployed backend URL when building each frontend for deployment.
