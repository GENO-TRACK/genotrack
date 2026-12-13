# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Authentication API

The sign-up and sign-in screens use the GenoTrack API for registration, email OTP verification, login, and login OTP verification. The API base URL defaults to `http://localhost:3000`; set `VITE_API_BASE_URL` to your backend URL when running or building the website for another environment.

## Running the backend locally

The NestJS API lives in `Back End`. From the repository root, install its dependencies and create a local environment file:

```powershell
cd "Back End"
npm install
Copy-Item .env.example .env
```

Set the values in `Back End/.env` before starting the API. MongoDB must be running or `MONGODB_URI` must point to a reachable MongoDB instance. Set a valid Brevo API key and verified sender email to send registration and login OTPs. Generate fresh secrets for `JWT_ACCESS_SECRET`, `NATIONAL_ID_ENCRYPTION_KEY` (32 random bytes, hex-encoded), and `LOOKUP_HMAC_SECRET` (at least 32 random bytes); do not use example or placeholder values for real data.

Set `ADMIN_EMAIL` to the trusted administrator's email before that person signs up. That verified address receives the initial admin role; other verified accounts remain pending until an administrator assigns a role from **Access Requests**. Existing admin accounts need their `role` set to `admin` in MongoDB once before using the access-request page. Do not assign admin roles based on a National ID.

Generate three independent local secrets with Node.js, then copy each output into its matching `.env` entry:

```powershell
node -e "const c=require('node:crypto'); console.log('JWT_ACCESS_SECRET='+c.randomBytes(48).toString('base64url')); console.log('NATIONAL_ID_ENCRYPTION_KEY='+c.randomBytes(32).toString('hex')); console.log('LOOKUP_HMAC_SECRET='+c.randomBytes(32).toString('base64url'))"
```

Start the backend in one terminal:

```powershell
npm run start:dev
```

From the repository root, start the frontend in a second terminal:

```powershell
npm run dev
```

Alternatively, start the backend from the repository root with `npm run dev:backend`.

The backend allows `http://localhost:5173` by default. Set `FRONTEND_ORIGIN` in `Back End/.env` if the frontend uses a different origin. National IDs must contain digits only.

## Local frontend demo (no backend)

For frontend-only testing, set `VITE_DEMO_MODE=true` in the ignored root `.env.local` file and run `npm run dev`. The tracked `.env.production` enables the same public demo for production builds: the sign-in page lists test accounts for each role; select one and use OTP `1234`. Sign-up is simulated locally too: verify with OTP `1234`, then sign in as the demo admin and assign the new account a role from **Access Requests**. New demo registrations are kept in the current browser tab's session storage. Demo mode does not call the API or provide real authentication. Anyone who can access a deployed demo can use every demo role, so do not put real or private data in it. Remove `VITE_DEMO_MODE=true` from `.env.production` to restore backend authentication.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
"# genotrack" 
"# genotrack" 
"# genotrack" 
"# genotrack" 
