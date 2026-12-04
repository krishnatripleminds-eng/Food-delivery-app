# Mealora mobile release configuration

## Google sign-in

The mobile client reads `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` from `apps/mobile/.env.local`. Create the Web and Android OAuth clients in the Firebase project's Google Cloud credentials page. Register the Android client with package `com.mealora.mobile` and the release/debug SHA-1 fingerprints used to build the app. Copy only the client IDs into the Expo environment; never copy a client secret into the app.

After setting the values, restart Metro and verify cancellation, successful sign-in, invalid credentials, persisted session, API access, and sign-out on the Android emulator.

## Online payments

COD remains the default working method. The API payment abstraction supports provider initiation, pending/failed/captured transitions, webhook verification, idempotency, and customer-scoped payment reads. A production provider is not selected or configured in this repository. Before enabling online methods, choose the provider, configure `PAYMENT_PROVIDER`, `PAYMENT_PROVIDER_PUBLIC_KEY`, `PAYMENT_PROVIDER_SECRET_KEY`, and `ENABLE_PAYMENT_PROVIDER=true` on the API only, then implement that provider's server-side signature/webhook adapter. Do not add the secret to Expo variables.

## Support tickets

The API exposes authenticated `GET /api/v1/support/tickets` and `POST /api/v1/support/tickets`. Apply migration `20261021130000_support_tickets` before using the feature. The customer identity comes from Firebase bearer authentication; an optional order reference is accepted only when it belongs to that customer. The mobile Help screen displays categories, validates descriptions, submits tickets, and shows returned references/history.
