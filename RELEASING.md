# Releases and updates

**English** · [Español](RELEASING.es.md)

## Prepare a release

1. Review the [MIT license scope](LICENSE) and [Third-Party Notices](THIRD_PARTY_NOTICES.md). Before publishing, verify redistribution rights for the actual archive or hosted assets, preserve applicable notices, and satisfy any corresponding-source obligations. The imported `pmd/` catalog, reference sheets in `ATTACKMOVESSPRITES/`, and local `dist/` builds are excluded from Git. Files excluded from Git can still be present in the Windows archive.
2. Update the version in `package.json` and `package-lock.json`, add its changes to [CHANGELOG.md](CHANGELOG.md), run `npm test`, and import sprites with `npm run import:pmd` before building with `npm run dist:folder`. The Windows build includes the catalog and its credits. To package the lossless catalog, run `python scripts/optimize-pmd.py` and set `SC_LOSSLESS_ASSETS=1` before building.
3. Inspect the output for local profiles, databases, or credentials. Test on Windows with a fresh profile and an existing one. Check that the app preserves the OBS URLs and settings. [Pilot checklist in Spanish](README.es.md#checklist-del-piloto)
4. Tag the Windows build's source as `vX.Y.Z` and attach the portable Windows x64 ZIP to the GitHub release. GitHub provides its own source ZIP and tarball for the tag. [GitHub Releases documentation](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)

GitHub Actions runs the test suite on Windows with Node.js 24. [CI runs](https://github.com/Only4Dev/StreamCompanions/actions)

## Run your own portal

Copy `cloud/wrangler.example.jsonc` to `cloud/wrangler.jsonc` and set your Worker name and D1 binding. Test database migrations against a test database first. Configure the Worker secrets `TWITCH_WEB_CLIENT_ID`, `TWITCH_WEB_CLIENT_SECRET`, `KICK_WEB_CLIENT_ID`, `KICK_WEB_CLIENT_SECRET`, and `KICK_TOKEN_KEY`. Register the HTTPS callbacks `/auth/twitch/callback` and `/auth/kick/callback`, and the Kick webhook `/webhooks/kick`. Configure the desktop build to use your portal and Twitch Client ID.

## Update policy

**About → Check for updates** compares the installed version with the latest stable GitHub release. The portable Windows app can download the release ZIP, verify the SHA-256 digest published by GitHub, and relaunch from a new folder. Install 1.1.0 manually once when upgrading from 1.0.0.

The app stages the complete ZIP before launching it. The previous installation remains available. Incremental patches with signed manifests are planned. Update packages will leave the Electron profile, SQLite, user settings, credentials, imported assets, and OBS URLs untouched.


## TikTok LIVE beta

The standard Windows archive on release 1.3.1 includes the TikTok Beta connection. Existing 1.3.1 installations need a manual download because the release version is unchanged.

1. Register a Web Login Kit app with TikTok and enable `user.info.basic` and `user.info.profile`. Register the Worker URL ending in `/auth/tiktok/callback`. The username permission is required for channel pairing and chat-progress linking.
2. Apply D1 migrations and configure `TIKTOK_WEB_CLIENT_ID` and `TIKTOK_WEB_CLIENT_SECRET` in Cloudflare. Keep these values out of the desktop package. A test desktop can use `STREAM_COMPANIONS_TIKTOK_SIGN_KEY` if its LIVE connector requires an Euler Stream key.
3. In the Windows app, use **Connections → Connect TikTok**. Add the existing Pokémon sources plus **TikTok notices** to the streaming scene. Verify the notices source with its Test button.
4. Set `TIKTOK_LINK_TRUSTED_COMMUNITIES` to the comma-separated community IDs of the controlled pilot channels. The desktop relays chat events, so global progress linking is limited to explicitly trusted pilot communities.
5. Start a real TikTok LIVE and test join, summon, catch and reconnect. Link a viewer from the portal and test a simultaneous catch across linked chats. Check that Twitch and Kick continue working while TikTok reconnects.

## Portal performance checks

- Identify the affected route and compare Worker CPU, memory errors and D1 rows read before and after a change.
- Keep personal data private. Cache versioned shared assets and load heavy controls only when they are used.
- Run `node scripts/build-portal-assets.js` before deploying the Worker. Bump the asset directory version in `cloud/static-portal.js`, the generator, the dex loader and `cloud/public/_headers` when changing generated assets, so browsers refresh immutable URLs.
- Use `EXPLAIN QUERY PLAN` before adding an index. Check that the query uses it with the same filters and sort order as production.
- Run the unit and integration suite, then exercise the relevant browser flow with a large collection. Verify changes still persist after reloading.
- Deploy compatible indexes before the Worker. Smoke-test public routes and check the authenticated workflow and Worker metrics after publishing.
