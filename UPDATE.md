# Beyond Leveling — release polish (23.12.2026)

Based on main's verified app/page.tsx blob 659a43c5a4da772ddf644f65aa57f279a3995db4.

## Install on your Windows project
1. Save current work. Extract this archive into C:\Users\pavlo\quest-app, retaining the paths inside the archive; confirm replacement for app/page.tsx and app/native/notification-plan.ts. The tests folders have matching regression tests.
2. Run `npm run test:native`, `npm run test:native:ui`, and `npm run build` (see actual scripts in package.json). Run `node tests/release-polish.cjs` as an added check.
3. Commit and push a branch, use the Vercel Preview and then merge. For physical Android/iOS builds, regenerate the native web bundle and sync Capacitor using the project's existing commands. A web deploy alone will not update an installed native binary.

## Database privacy (separate step)
The app works with the existing leaderboard during rollout. AFTER the new version is deployed, inspect the existing Supabase profiles policies. Review then run supabase/migrations/20261223_release_privacy.sql in Supabase SQL Editor. It creates a limited authenticated leaderboard API and adds restrictive owner policies to profiles, preserving existing policies. It also protects role and is_premium from direct client writes. This is a new migration: not run, not validated against live production. Verify login, profile saving, leaderboard (including another test account), and subscription/admin workflows immediately afterward. Older app versions using the direct leaderboard query may see only their own row after the migration; deploy updated clients first. Do not reapply the old settings migration.
If this SQL fails, its transaction should roll back; do not run partial statements separately. Save the error and ask for review.

## Changes
- New one-time Gym tutorial notice explaining Architect's workouts and editable goals. Existing tutorial indexes retained.
- Prayer notification and schedule removed; historic records preserved.
- Weight Day retired; old active Extreme Training becomes optional Extra Training, and new optional activities never increase regular workout demands. Cold Shower may be swapped or skipped. No additional XP/stat loss on skip; previous penalties are not refunded.
- Purple theme unlock and matching background tint at Level 15; Settings color choice still works; red danger view remains distinct.
- Register content and chrome stay hidden until rails animate; original animation retained.
- Original onboarding wording, not source-inspired wording.
- Native reminders skip retired/optional penalties.
- New server-projected leaderboard client with migration-compatible fallback.

## Verification and limits
Passing local DOM tests: native health/settings, returning/guest auth, keyboard rails; 11 native planning tests; new release-polish unit test. Not a complete Next production build and not tested on a physical iPhone or Android.
The app still uses the established Europe/Zagreb daily reset for existing accounts. Changing the server/native Health and historical reset clock safely requires a separate migration and physical-device tests. Do not silently change existing users' day boundaries.
Cross-device data conflicts and server-authoritative XP anti-cheat are not fully solved. The new SQL protects private profiles and access roles, not the integrity of all client-submitted XP. No live Supabase policies were modified. Asset provenance and trademarks still require independent confirmation.
