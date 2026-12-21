# Username-based accounts (staged)
 
Existing email/password users retain their UUIDs, records and email account
recovery. New accounts use a username and password only. The reserved
`accounts.meomum.invalid` alias is internal to the authentication server,
random per account, is not an email destination, and is never presented to
users. No confirmation setting is changed for legacy accounts.

Deploy only after an authorized Supabase project administrator is connected:
 
1. Apply `supabase/username-accounts.sql`. Check that the two new tables have
   RLS enabled and no anon/authenticated grants. Do not modify `meomum_records`.
2. Deploy `username-auth` from `supabase/functions/username-auth/` with both
   source files. The endpoint must accept requests before login (set the Edge
   Function gateway JWT verification to false; the function itself handles
   validation and rate limiting). Use only the built-in server-side
   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY variables.
   Keep password confirmation enabled for legacy accounts. Never expose
   secrets in GitHub Pages.
3. Test the deployed function with two disposable accounts: username
   registration without email, duplicate username, failed password,
   sign-in, recovery-code rotation, one-time reset, private record isolation,
   and legacy email sign-in. Remove only disposable test accounts afterward.
4. Until these tests succeed, do not enable the frontend feature flag.
   Check deployment on mobile Safari and confirm old sessions still work.
 
Limitations: the username rate limiter is per action/account and global per
10-minute bucket; a CAPTCHA and operational monitoring may be required before
broader public use. A recovery code has 128 bits of randomness and only its
SHA-256 digest is stored; users must save the code securely. Losing both
password and recovery code means the account cannot be recovered automatically.
Verify the deployment accepts the reserved internal alias and handles session
revocation on password change. This staging code has not been deployed to
Supabase.
