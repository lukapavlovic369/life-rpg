# Beyond Leveling — Settings integration

The repository can stay named `life-rpg`; the public app name remains **Beyond Leveling**. This archive is a source snapshot, not an installed app or a live deployment. It preserves the supplied application and adds Settings above System Pause in System Portal.

## Run locally (Windows, macOS or Linux)

Use Node.js 22.18+ and the same existing Supabase project configuration as your working app. Keep your existing `.env.local` outside the ZIP and do not commit secrets. Set the same public Supabase URL and publishable key used by Vercel. No service-role key belongs in application or native build environment variables.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. You can try isolated local demo mode at http://localhost:3000/?dev=1. It never writes to the live account; password changes, account deletion and feedback submissions are deliberately disabled in local demo mode. Theme unlocks at level 50, keeps the unlock after level loss, and can be manually switched back to blue (background unchanged). Preferences are saved in the current player's existing state. Distance converts from canonical km and weight converts from kg where relevant, without changing quest targets. Notifications means device reminders; necessary in-app prompts remain. Native device notification permission is separate.

The first version uses English only. The support address is beyondagency02@gmail.com. Bug reports and suggestions use a database ticket, with a manual email alternative. They are **not automatically emailed**.

## Enable the backend (required before release)

1. Back up your existing Supabase database. Inspect the live `public.profiles` schema, foreign keys, data ownership, existing RLS rules, storage and other user-linked tables. The repo uses `profiles.id` and `profile_state`; this migration assumes the profile ID equals the Supabase Auth user ID. No production schema or credentials were supplied here.
2. In your existing Supabase dashboard, use SQL Editor to execute the contents of `supabase/migrations/20261220_settings.sql`. This creates the feedback table and RPC plus a cascading Auth-to-profile relationship. The transaction aborts if the expected table or ID relationship is absent or if orphan profiles exist. Do **not** manually delete orphan profiles just to make this pass. If it fails, stop and investigate.
3. Deploy `supabase/functions/delete-account/index.ts` as the Edge Function **delete-account** in the same project. With the Supabase CLI installed, logged in and linked to your verified project, the command is `supabase functions deploy delete-account --no-verify-jwt`. The function itself verifies the JWT against Supabase Auth, verifies the current password and takes the target ID exclusively from the authenticated user. Leave Supabase's server-side secret environment intact. Never paste the service role key into client code, chat or the Git repository. The function refuses to run until the migration's cascade check passes.
4. Sign in with a disposable test account. Check display name, cloud sync, password changes, notifications, feedback, and both rejection and successful deletion. Verify the test profile and feedback rows are deleted and the old username cannot sign in. Check that unrelated players and data remain unchanged. Review any extra user data tables/storage before promising complete deletion.
5. The operator can view submitted tickets in Table Editor > `player_feedback`; other users cannot read them. If desired, later add a server-side email workflow for new tickets. Use an authenticated real account only for these integration tests.

## Privacy and terms

English draft documents are in `app/lib/legal-content.json` and published static pages `/privacy.html`, `/terms.html`, `/delete-account.html`. Run `npm run build:legal` after editing the JSON. The account deletion page gives both in-app and email instructions, including when a user cannot sign in. Before production, fill in and verify the actual data controller/business identity, relevant retention periods, processing details, support handling, and privacy/store disclosures. These are drafts, not a legal review or approval from either store.

## Mobile build

Existing iOS HealthKit bridge is preserved; Capacitor Haptics and local notification preferences are connected. The Android scaffold has been added; Android activity tracking, permissions, icon, signing, alarms, and native interaction require actual device/build verification before launch. The app can schedule supported reminders when allowed by the operating system; exact delivery is not guaranteed by Android or iOS. Use a Mac with Xcode for iOS; Android Studio for Android (including Windows). Build using your real public Supabase configuration.

```bash
npm run ios:sync
npm run ios:open
# or
npm run android:sync
npm run android:open
```

No real App Store/Google Play purchase integration has been added. Restore Purchases is intentionally not shown as a fake action. Store distribution, signing, billing if applicable, and store review are separate steps. Do not publish an unsigned/debug build.

## Verification

```bash
npx tsc --noEmit
npm run test:native
npm run test:native:ui
npm run native:build
```

TypeScript, 10 notification-plan tests, JSDOM DOM integration tests for settings (including simulated support/password/deletion failure), and a static native web build passed in the development environment. Plugin sync succeeded for Android and iOS. Tests do not connect to a real account or database. No migration, live account deletion, production deploy, Xcode/Gradle native compile, or physical-phone test was performed here. The static build used dummy configuration for compilation only; generated assets and dummy config are excluded from this source archive. Build locally with your working public config.

The prior Health test expected an outdated auto-reward behavior; the supplied latest app no longer automatically rewards Apple Health totals. The updated test preserves the supplied app's actual behavior rather than changing the quest system.

The stale nested `beyond-leveling.zip` from the original repository is omitted to avoid accidentally restoring old code. The current source tree is included. Generated dependencies, build output, and local secret/signing files are also omitted. The original repository has not been modified.
