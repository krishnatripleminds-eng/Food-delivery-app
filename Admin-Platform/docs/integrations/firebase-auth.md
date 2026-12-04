# Firebase Authentication setup

The Firebase Web SDK and server verification abstractions are implemented, but live authentication
is disabled until a real Firebase project is configured.

Before enabling `NEXT_PUBLIC_ENABLE_FIREBASE_AUTH` and `ENABLE_FIREBASE_AUTH`, configure the Email/
Password, Google, and Phone providers in Firebase Authentication. Add the development/staging/
production authorized domains, configure the SMS region policy, and use Firebase-supported test
phone numbers for local development. Do not disable reCAPTCHA or app verification in production.

Store only web identifiers in `apps/web/.env.local`; keep the Admin service-account email and private
key in `apps/api/.env` or a deployment secret manager. Never commit service-account JSON or private
keys. App Check should be developed in monitor mode and enforced only after each production domain
has been registered and verified.
