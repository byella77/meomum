# Meomum push notification deployment
The GitHub Pages service worker and settings UI are ready. Real background delivery **requires** the existing Supabase project owner to deploy the server function. No private credentials are committed to Git, and the UI reports an error until the server is reachable.

1. In the existing Supabase project, run `supabase/push-schema.sql` in SQL Editor. The subscription table is service-role-only.
2. Generate a VAPID pair (e.g. `npx web-push generate-vapid-keys`) and a high-entropy cron secret. Configure Edge Function secrets `MEOMUM_VAPID_PUBLIC`, `MEOMUM_VAPID_PRIVATE`, `MEOMUM_VAPID_SUBJECT` (a valid mailto: or HTTPS contact), and `MEOMUM_CRON_SECRET`. Do not publish private values.
3. Deploy `supabase functions deploy meomum-push --no-verify-jwt` to the existing linked project. The function explicitly verifies user JWTs for settings and requires the independent cron secret for dispatch.
4. Enable Supabase Cron / pg_net. Create a job every minute (`* * * * *`) posting JSON `{"action":"dispatch"}` to the deployed function URL, with `Content-Type: application/json` and `x-meomum-cron` set to the secret via Supabase Vault. Do not hardcode it in public SQL. The dispatcher calculates local dates/times, skips completed records, claims each delivery atomically, and deletes expired subscriptions.
5. On an iPhone with web push support, add the existing app to Home Screen in Safari, launch it from its icon, sign in, enable a reminder, and choose a time within the next few minutes. Verify permission, actual locked-screen notification with existing icon, tap routing, and completion suppression. Test two separate users and disable/sign-out.
6. Confirm scheduled jobs are enabled and logs show successful delivery. Push timing remains subject to device/OS and network conditions. The backend is not deployed automatically by GitHub Pages.

The service worker deliberately does not cache account data. The app's existing record sync handles the new `practiceDone` field, and the original `acted` and `reflection` fields are preserved.
