# Pitch In

A mobile-friendly sign-up sheet for potlucks, activities and volunteer shifts. Organizers can set limits or let guests add their own items. Creating a sheet and signing up are both account-free. Only organizers can change or remove entries.

## Deploy from GitHub to Cloudflare Workers

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/), select **Workers & Pages → Create application → Import a repository** (or **Connect GitHub**). Choose Workers. The app uses server code and a D1 database.
2. Give Cloudflare access to this repository and select it. Use Worker name **pitchinlist**, production branch **main**, and the repository root. Use Node 24. Set the build command to `npm test` and deploy command to `npx wrangler deploy`.
3. Deploy. Wrangler can provision the D1 database on first deployment. If prompted, create or select **pitchinlist-db** for binding **DB**. Keep the same database on future deployments. The app creates its table on first use.
4. Visit the workers.dev URL, create a test sheet and open its shared link in a private window. Check that a guest can sign up and only the organizer can edit or remove the signup.
5. In the Worker, select **Settings → Domains & Routes → Add → Custom Domain**. Enter the domain you own and confirm the DNS changes after reviewing them. Cloudflare manages the DNS record and certificate. Check HTTPS before sharing the address.

## Private admin links

After creating a sheet, save the **private admin link** in a password manager. It is shown once. Anyone who opens it can view participant names, edit or delete this sheet and manage sign-ups. Use **Share guest link** to send the public invitation while keeping the private link on screen.

- The original browser owns sheets created while signed out. For signed-in organizers the account owns the sheet. Owners can use **Private admin link** to generate, replace or disable a link, including on older sheets. Changing the public link does not revoke the admin link.
- Each link carries a random token in the URL fragment. The app removes it from the address bar, keeps it in tab storage and authenticates sheet requests against a stored digest. **End admin access** clears that tab's access. Replacement or revocation blocks future requests with the old link. A link does not grant account access or the ability to replace itself.
- Keep the original browser data or link the sheet to an account for permanent ownership. Losing the private link and the original browser data can lock you out of an unlinked sheet. Avoid creating sheets on shared devices.

## Optional organizer accounts

Create an organizer account with a username and a password of at least 12 characters. Save your password in a password manager. In **Account → Generate recovery code**, save a single-use backup in a safe place. Use **Forgot password?** to enter it. Changing or resetting a password invalidates all sessions and earlier codes. Log in from another device on the same deployment to manage sheets. Sessions expire after 30 days. Log out on shared devices.

For sheets created while signed out, sign in on the original browser and hostname. Select **My sheets → Link existing sheets to an account**. Only link sheets you own. Linking moves sheets owned by that browser into your account. Existing admin links stay valid until replaced or revoked. Separate deployments with different databases do not share accounts or sheets.

Anyone with a sheet URL can view event information and item details. Avoid sensitive information in shared fields. Guests can see their own entries on the browser where they signed up. Only organizers, including holders of a private admin link, see the full list of names.

## Custom links and the practice tour

On the homepage, select **Take a tour** or tap Clip to try a practice potluck. Clip guides you through the full-page editor, guest link preview, inline sign-up and organizer controls. Practice data stays in memory. Leaving the tour discards it without creating a sheet, claiming an address or saving a sign-up.

On a real sheet, the organizer can select **Link & QR → Customize link** and enter a name such as `youth-potluck`. Use 3–48 letters, numbers or single hyphens. System paths, ID formats and previously claimed names are reserved. Choose the default random address if the event should be hard to guess. The app does not restrict attendance to invited guests.

Changing or removing the custom name retires that address and its QR code. Only the same sheet can reuse the name. Random links continue to work. Deleted sheets leave their custom names reserved to prevent old invitations from reaching another event.

## Version 1.1

- Open an organizer-owned sheet to edit event information and preset spots, duplicate the event without sign-ups, or permanently delete it. The server rejects stale edits and prevents removal of occupied rows.
- Use **Share** on any real sheet or its dashboard card to open your phone’s share menu. On browsers without sharing, **Copy link** copies the guest URL. **Link & QR** generates a downloadable QR code locally. Anyone with the code has the same access as someone with the link.
- Under **Link & QR → Download a slide**, select **16:9 Wide** (1920 × 1080) for a screen or **1:1 Square** (1080 × 1080) for a post. Both PNGs include the sheet name, Clip, the guest address and its QR code. Download a fresh slide if you change the custom link.
- New sign-ups appear on the organizer dashboard. It refreshes every minute while visible. Viewing a sheet clears its unread count.
- Use **Install Pitch In** in the footer for phone installation. HTTPS is required. The service worker serves an offline notice and never stores private responses.
- See the [privacy policy](https://pitchinlist.com/#privacy). The same D1 database continues to hold existing users and sheets. New tables are created automatically.

## Optional tip link

Set `TIP_URL` on the Cloudflare Worker to a public HTTPS tipping page you control. The **Buy me a coffee** button opens that page in a new tab without sharing the sheet address. The button stays hidden if the URL is missing or invalid. Never use a payment API key or a private dashboard URL. To preview the button locally, run `TIP_URL=https://example.org/coffee npm run dev`.

## Cloudflare settings for email and spam protection

Open **Workers & Pages → pitch-in → Settings → Variables and Secrets** on your production Worker. Use runtime secrets for the values below, including the sender and site key so they persist across Wrangler deployments. Never commit credentials. The Turnstile site key is public in the browser.

### Verification, password resets and email alerts

1. In [Resend](https://resend.com/domains), verify a sending domain you control. Add its requested DNS records. Create a sending-only API key scoped to that domain.
2. Add **RESEND_API_KEY** and **EMAIL_FROM** together to the Worker. Use a verified sender such as `Pitch In <hello@notify.pitchinlist.com>` if you verified `notify.pitchinlist.com`. Deploy the changes. Alert links default to https://pitchinlist.com. For another deployment, set **APP_ORIGIN** to its trusted HTTPS origin.
3. Register with a test email and use the code within 15 minutes. Existing organizers can use **Account → Verify email**. Log in using the username or verified address. Try **Forgot password?** and opt into sign-up emails in **Account**. Email alerts omit participant names and are limited to ten per organizer per ten minutes.
4. Without both settings, registration uses usernames, recovery requires a previously saved backup code and notifications appear in the app. Accounts without a verified email or backup code cannot self-recover.

### Spam protection

Rate limits and a hidden spam field work without external settings. To enable an additional challenge, create a [Cloudflare Turnstile](https://dash.cloudflare.com/) managed widget for your live hostname. Add **TURNSTILE_SITE_KEY** and **TURNSTILE_SECRET_KEY** together and deploy. Check a real guest link after enabling it. A misconfigured key or hostname can prevent submissions.

## Development

Use Node 24 and run `npm ci`, then `npm test`. Run `npm run dev` for a local preview on http://127.0.0.1:4173 with a temporary in-memory database. Run `npm run deploy -- --dry-run` to validate the Worker build. Keep all credentials, live database exports and personal data out of Git.

## License

Pitch In is available under the [MIT License](LICENSE). QR generation uses [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase under MIT.
