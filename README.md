# Pitch In

A mobile-friendly sign-up sheet for potlucks, activities and volunteer shifts. Organizers can set limits or let guests add their own items. Guests can sign up without an account. Only the organizer can edit or remove entries.

## Deploy from GitHub to Cloudflare Workers

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/), select **Workers & Pages → Create application → Import a repository** (or **Connect GitHub**). Choose Workers. The app uses server code and a D1 database.
2. Give Cloudflare access to this repository and select it. Use Worker name **pitchinlist**, production branch **main**, and the repository root. Use Node 24. Set the build command to `npm test` and deploy command to `npx wrangler deploy`.
3. Deploy. Wrangler can provision the D1 database on first deployment. If prompted, create or select **pitchinlist-db** for binding **DB**. Keep the same database on future deployments. The app creates its table on first use.
4. Visit the workers.dev URL, create a test sheet and open its shared link in a private window. Check that a guest can sign up and only the original browser can edit or remove the signup.
5. In the Worker, select **Settings → Domains & Routes → Add → Custom Domain**. Enter the domain you own and confirm the DNS changes after reviewing them. Cloudflare manages the DNS record and certificate. Check HTTPS before sharing the address.

## Organizer accounts

Create an organizer account with a username and a password of at least 12 characters. Save your password in a password manager. There is no password recovery service. Log in from another device on the same deployment to manage sheets. Sessions expire after 30 days. Log out on shared devices.

For sheets created before accounts were available, sign in on the original browser and hostname. Select **My sheets → Link existing sheets to an account**. Only link sheets you own. Linking moves all sheets managed by that browser into the signed-in account. Separate deployments with different databases do not share accounts or sheets.

Anyone with a sheet URL can view event information and item details. Avoid sensitive information in shared fields. Guests can see their own entries on the browser where they signed up. Only the organizer sees the full list of names.

## Development

Use Node 24 and run `npm ci`, then `npm test`. Run `npm run dev` for a local preview on http://127.0.0.1:4173 with a temporary in-memory database. Run `npm run deploy -- --dry-run` to validate the Worker build. Keep all credentials, live database exports and personal data out of Git.

## License

Pitch In is available under the [MIT License](LICENSE).
