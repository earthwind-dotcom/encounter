# Sign in with Google

Encounter can offer "Continue with Google" on the sign-in and sign-up pages, and "Connect Google"
on a person's page. It's OpenID Connect (authorization code flow with PKCE), written in
`src/lib/google.ts` with no library and no hosted auth service, and it ends in the same session
cookie a password sign-in gets. The buttons only appear once both variables below are set.

## Setup (about 15 minutes, once)

Use a **new** Google Cloud project. Don't reuse `encounter-mail`: its consent screen is set to
*Internal* (only understaffed.tech accounts), which would block everyone else.

1. **Project.** console.cloud.google.com → New project → `encounter-signin`.
2. **Branding** (Google Auth Platform → Branding). App name `Encounter`, support email team@,
   app logo optional, app home page `https://encounter.understaffed.tech`, privacy policy
   `https://encounter.understaffed.tech/privacy`, authorized domain `understaffed.tech`.
3. **Audience: External.** Then **Publish app** (move it out of *Testing*). With only the basic
   scopes below, Google doesn't require a review, and in Testing only listed test users can sign in.
4. **Data access.** Scopes `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   Nothing else; these are non-sensitive.
5. **Client** (Google Auth Platform → Clients → Create client). Type **Web application**, name
   `encounter-web`. Authorized redirect URIs:
   - `https://encounter.understaffed.tech/auth/google/callback`
   - `http://localhost:3000/auth/google/callback` (local development)
   Copy the **Client ID** and **Client secret**.
6. **Railway** (encounter service → Variables): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. The
   redirect address is built from `SITE_URL`, so it must match a URI from step 5 exactly.
   Locally, put the same two in `.env.local` (ignored by git).

Optional: Branding → submit for **brand verification** so Google shows the Encounter logo on the
consent screen. Takes a few days; sign-in works without it.

Keep the secret in Railway and the Keychain, never in this repo.

## How accounts are matched

- A Google account is linked by its stable ID (`sub`), stored in the `identities` table.
- First Google sign-in with a new email: a new account with no password. The person can add one
  later with "Forgot your password?".
- First Google sign-in whose email already has an account: linked automatically only when Google
  is authoritative for that address (Gmail, or a Google Workspace domain). Otherwise the person is
  asked to sign in with their password once and press "Connect Google" on their page. That stops
  someone whose Google account carries an old address of yours from getting into your account.
- Connecting from a page needs that session to be live when the link is made, someone who signed in or confirmed it's
  them a short while ago, and an address Google has verified.
- A connected Google account is never replaced. The person disconnects the old one first.
- Setting a new password (by email link or from an admin) removes a Google account whose email isn't the account's own,
  in case someone else connected it. The person can connect it again from their page. Someone who only ever used Google
  and whose Google address has since changed signs in with the new password from then on, or connects Google again.
- Disconnecting Google is allowed only when the account has a password, so nobody locks
  themselves out. Deleting the account deletes the link.
- `ADMIN_EMAILS` applies to Google sign-ups exactly as to password sign-ups.

## Troubleshooting

- **"Google sign-in didn't work"** and `[google] sign-in failed:` in the Railway logs. Most often
  `token endpoint 400`: the redirect URI doesn't match step 5, or the secret is wrong.
- **Error 400: redirect_uri_mismatch** on Google's page: same cause, seen from Google's side.
- **Only some people can sign in**: the app is still in *Testing* (step 3).
