# Blood Bridge

A portfolio simulation of coordinating blood requests between donors, requesters and hospitals. Use fictional information and sample documents only. The matching rules and 90-day interval are application examples. This project cannot assess medical suitability or dispatch emergency services.

## Try the local demo

Use Node.js 22 and run the following commands in the project root.

    npm ci
    npm run demo

Open [Donor Dashboard](http://127.0.0.1:3347/donor-dashboard.html) to start as Maya. Use Switch profile to change accounts. For a multi-user walkthrough, open [the profile chooser](http://127.0.0.1:3347/login.html) in separate tabs. Each tab has its own profile.

1. Choose Requester and open the two-unit sample request in My requests.
2. Accept as Maya. The first pledge leaves one unit open. Try withdrawing it and accepting again.
3. Accept as Dev. Both pledges now appear on the requester dashboard.
4. Choose Hospital and confirm the simulated donations. Check the donors? histories and update the hospital?s sample inventory.
5. Choose Administrator to view totals.

Restart the demo to clear all changes. The separate loopback process uses an in-memory store, ignores Firebase credentials and disables uploads. Never publish the demo server. External maps, geocoding and fonts may need internet access.

## Firebase mode

1. Configure Email/Password and Google sign-in in Firebase Authentication. Add the local and deployed domains to the authorized domain list. Confirm the web app config in public/js/firebase-config.js belongs to your project.
2. Create Firestore and provide the matching service account through a host secret named FIREBASE_SERVICE_ACCOUNT containing single-line JSON, or an ignored serviceAccountKey.json in the project root. Never put a private key in public files.
3. Use .env.example as a reference. The optional ADMIN_KEY is a legacy document-review fallback for verified accounts. Prefer a Firebase admin custom claim set by a trusted operator and leave the key empty. Only the custom claim enables platform analytics.
4. Run npm start. The default port is 3336. The Firebase server starts listeners and expires open requests with an elapsed expiry date every minute. Use a separate development project for experiments.
5. Donors can register without signing in. Choose Start verification and use a verified Firebase account with the registered email. On the first verified dashboard or verification request, the server links the pending registration or upgrades an existing UID-owned donor. Email verification activates demo matching without admin approval or documents. Pauses, pledges, the simulated 90-day interval and missing coordinates still limit availability. Email verification says nothing about medical eligibility. Hospitals submit documents from their accounts. Ownership uses Firebase UIDs. Older data without ownerUid requires manual review and migration. Never assign profiles based solely on a phone number.

## Design

Browser pages use the Firebase client SDK for identity. Express verifies ID tokens and reads and writes Firestore through the Admin SDK. Restrict direct client database access separately in the Firebase console. Server-sent events carry refresh signals only. Connected pages fetch updated data through the API. There is no SMS or background push service.

- GET /api/donors supports bloodGroup, compatible, city, latitude, longitude, radius and offset. GPS searches use geohash bounds followed by distance checks. Public coordinates are rounded.
- GET /api/account returns the signed-in user's profiles, requests, matching alerts, hospital work and donation history.
- POST /api/emergency/create accepts signed-in or guest submissions. Guests can refresh, cancel or confirm their own manual requests on the request page using a browser cookie lasting seven days from their latest submission. Clearing cookies removes that access. The endpoint opens a request for 1 to 10 units. Targeted requests take one unit. Manual location uses a known city centre. Selecting a verified hospital uses its recorded position.
- POST /api/emergency/:id/respond accepts accepted, rejected or withdrawn. A transaction checks donor eligibility, ownership, distance, target and capacity before reserving one unit per donor.
- POST /api/emergency/:id/complete confirms a fully pledged request. Linked hospital accounts confirm their own cases. Requesters confirm manual entries. Cancellation releases donors without creating donation history.
- PATCH /api/account/inventory/:id updates simulated inventory and writes history independently of pledges.
- GET /api/health reports process health only.

## Tests and deployment

Run npm test. The tests exercise the Express routes with mock identities and serialized in-memory transactions. CI runs the same command without cloud secrets. Test Firebase sign-in, real transaction contention, document storage and browser layouts separately before publishing.

Deploy only the Firebase server with HTTPS, persistent private storage for uploads, streaming responses enabled and provider credentials configured outside Git. Review access rules, map usage policies, retention and database read costs. Current statistics and listeners read whole collections and the request limiter is per process. Public discovery includes first names, groups and approximate locations. Use fictional data only.

## Bridge chat

Set GEMINI_API_KEY in the local .env or hosting secrets and restart Node. GEMINI_MODEL defaults to gemini-flash-lite-latest. Typed questions and up to three prior AI exchanges can go to Google. Use fictional details only. Reset clears page memory. Quick actions and donor counts use local logic. Missing credentials, quota limits or service errors fall back to built-in answers. Gemini usage may incur provider charges.
