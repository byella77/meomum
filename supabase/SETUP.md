# Account and private sync setup

The GitHub Pages app runs in guest mode until `account-config.js` contains
a configured project's public URL and **publishable** key. No service-role
key, database password, client secret or private user data belongs in Git.

1. Create a Supabase project on the Free plan. Apply `supabase/schema.sql`
   in the SQL editor. Verify that Row Level Security is enabled.
2. In Auth URL configuration, set the Site URL and allowed callback to
   `https://byella77.github.io/meomum/`. Enable email/password and email
   confirmation. Configure production email delivery if required.
3. Keep email/password as the only authentication provider. The app offers
   @naver.com by default, common alternative domains, or manual entry.
   Users can paste full email addresses, too.
4. Populate the public configuration file with only the project URL and
   publishable key; no OAuth provider credentials are needed.
5. Test registration, verification, sign-in, sign-out, password recovery,
   and data sync on separate browser profiles. Test that account B
   cannot read/modify account A's rows even with a direct Data API request.
6. Verify imported guest records remain stored in the original `meomum-v1`
   key and are copied only after explicit import. Verify offline editing,
   same-day conflicting edits, and resuming online.

Stored account records are partitioned by authenticated user ID. The client
uses a per-day revision check and preserves conflicts in local backups.
Automatically retrieved Bible text is not uploaded to the cloud; it can be
reloaded by date while user-authored notes, highlight metadata, photo data,
completion and settings within each daily record are synchronized.
The free database may pause after inactivity; local saving remains available.

Run `npm ci`, `npm run build:auth`, and `npm test` for reproducible client checks.
The integration remains unverified until a live project and end-to-end tests
are completed.
