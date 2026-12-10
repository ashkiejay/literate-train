# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

The implementation follows these decisions:

- Presentation tier decision: Use React routes and Bootstrap components with the shared API client; show loading, empty, success, and error states.
- Logic tier decision: Keep `/api` routes in Express and validation and business behavior in TypeScript services, with deliberate 4xx responses for invalid inputs.
- Data tier decision: Use Mongoose schemas for validation and MongoDB persistence; seed stable demo records with upserts without clearing user data.
- Activity tracking approach: Validate user and team IDs and existence, type, and minutes; store the activity with one point per minute and the current date.
- Team management approach: Create and list teams with names, mascots, and member IDs; default to an empty member list and validate supplied string IDs.
- Leaderboard approach: Sum activity points by team, sort totals descending, and assign 1-based ranks.
- Workout suggestions approach: Look up the user by email, select endurance for recent cardio activity or otherwise use the user's goal, and explain each suggestion. If no workouts match, return available workouts; the frontend currently requests suggestions for the seeded Mona account.

## Test plan

The initial baseline had four data contract failures (missing schema requirements), four API contract failures (unimplemented or incomplete behavior), and 15 frontend failures (missing API content and states). After implementation, the following checks passed:

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend` — 5 tests passed.
- API command: `npm run test:api --prefix octofit-tracker/backend` — 4 tests passed.
- Frontend command: `npm test --prefix octofit-tracker/frontend` — 15 tests passed.
- Backend build command: `npm run build --prefix octofit-tracker/backend` — passed.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend` — passed.
