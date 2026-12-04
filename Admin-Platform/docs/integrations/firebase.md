# Firebase readiness

Firebase is not implemented in Phase 2.8. The environment is prepared for a later authentication
phase only.

## Later setup checklist

1. Create separate Firebase projects for development, staging, and production.
2. Register the web application and record its public client identifiers in the web environment.
3. Create a server service account only when the backend authentication phase is approved.
4. Store the service-account email and private key in the API secret manager, never in the web app.
5. Restrict authorized domains and rotate credentials according to the deployment policy.
6. Implement token verification and role enforcement in the API before enabling the flag.

When approved, configure the Firebase Authentication providers required by the product (phone/SMS,
email/password, and Google), authorized domains, and the phone SMS region policy. Use emulator or
test-project credentials during local development; never exercise production SMS or credentials in
automated tests. Provider activation and backend token verification are separate implementation work.

Keep `NEXT_PUBLIC_ENABLE_FIREBASE_AUTH` and `ENABLE_FIREBASE_AUTH` false until that work is
approved. The current readiness module only reports configuration completeness; it does not load the
Firebase SDK or authenticate users.
