# Tasks for Cursor: finish the DDBS Nigeria update

Paste everything below the line into Cursor's chat (Agent mode), with this project folder open.

---

You are working in the "WC Prayer City" project (Vercel site + Firebase functions). Do these tasks in order. Stop and ask me before anything that deletes data, or if a step fails twice.

## 1. Sync the 2027 flyers from Google Drive

- The sync script `firebase/functions/scripts/uploadNigeriaProgramFlyersFromDrive.js` now looks for a Drive folder named "ddbs 2027 flyer" automatically.
- In PowerShell, from `firebase/functions`, run a dry run first:
  `.\scripts\syncNigeriaFlyers2027ThroughDecember.ps1 -DryRun`
- The first line should say `Using Drive folder "ddbs 2027 flyer" (...)`.
  - If it says the folder was not found, tell me to share the folder as Viewer with `firebase-adminsdk-fbsvc@bible-study-dashboard-99f2d.iam.gserviceaccount.com`, then stop.
- If the dry run lists flyers, run it for real:
  `.\scripts\syncNigeriaFlyers2027ThroughDecember.ps1`
- Then check that `js/ddbs-nigeria-flyer-manifest.js` changed and that images landed in `images/ddbs-nigeria/programs/2027-01` to `2027-12`.

## 2. Assign the two global roles in Firestore

- Ozi is the **Global Quality Manager** (unit id `global-quality-manager`).
- Oyewunmi is the **Global Product Manager** (unit id `quality-product-manager`; the label is now "Global Product Manager").
- Worker profiles live in the Firestore collection `nigeria_volunteers`. Each profile has a `units` array of `{ unitId, unitLabel, role }`, where role is `leader` or `member`.
- Write a one-off script `firebase/functions/scripts/assignGlobalRoles.js` that uses the Firebase Admin SDK and the service account JSON in the project root.
- The script finds each person's profile by name, or by email if I give one. It **prints the matching profiles first** and waits for me to confirm. If more than one profile matches, it asks me which one.
- On confirmation, it adds `{ unitId, unitLabel, role: 'leader' }` to that person's `units` array without removing their other units.
- Run it, show me the matches, and only write after I say yes.
- Alternative with no script: a Workers Coordinator can assign both roles in the hub under My members, then All workers.

## 3. Deploy the Firebase functions

- From `firebase/functions`, run `firebase deploy --only functions`. This makes the server use the new name "Global Product Manager".
- If the deploy asks for login, run `firebase login` first.

## 4. Deploy the website

- From the project root, run `npx vercel --prod`.
- This deploys everything in the folder, including other uncommitted edits (for example `contact.html` and `faq.html`). Before deploying, list them with `git status` and ask me if any should not go live.
- Do not deploy `_backup-before-redesign-2026-12-20/`. Check `.vercelignore` and add that folder if it is missing.

## 5. Check the live site

Open each of these and report anything broken:

- https://prayercityhtx.com/ng
- https://prayercityhtx.com/ng-hub (cream and chocolate design, program flyers in date order, 25 Dec "Open Doors" and 26 Dec "Ask Dad" showing)
- https://prayercityhtx.com/docs/ddbs-global-roles.pdf
- https://prayercityhtx.com/images/ddbs-nigeria/roles/global-quality-manager.png
- https://prayercityhtx.com/images/ddbs-nigeria/roles/global-product-manager.png

Then sign in on a phone and check:

- The dashboard has the bottom tab bar (Home, My units, Members, Reports, More).
- The "Up next" card and the check-in button work.
- Ozi and Oyewunmi each see a "Your global role" card on Home once task 2 is done.

## 6. Commit

Commit only these, with a short message, then push to main:

- `ddbs-nig.html`, `ng-open.html`
- `css/nigeria-refresh.css`, `css/nigeria-landing.css`, `css/billion-countdown.css`
- `js/nigeria-dashboard.js`, `js/nigeria-dashboard-report.js`, `js/nigeria-boot.js`, `js/nigeria-units.js`, `js/ddbs-nigeria-programs.js`, `js/ddbs-nigeria-hero-billboard.js`, `js/ddbs-nigeria-flyer-manifest.js`
- `fonts/`, `docs/`, `images/ddbs-nigeria/roles/`, `images/ddbs-nigeria/programs/2027-*`
- `firebase/functions/nigeriaVolunteer.js`, `firebase/functions/scripts/uploadNigeriaProgramFlyersFromDrive.js`

Never commit the service account JSON, `.env.local`, `contacts (4).xlsx`, `prayercity-signups.csv` or the backup folder.

## 7. Upload the documentation folder to Google Drive

Uploads `DDBS Nigeria Documentation/` (cards, unit guides, training, handbook) to Google Drive, into a new "DDBS Nigeria Documentation" folder next to the DDBS flyer folders. Uses the same Google sign-in as the flyer sync, but needs Drive **write** access.

```
cd firebase/functions
node scripts/uploadDocumentationToDrive.js            # dry run: lists what it will upload
node scripts/uploadDocumentationToDrive.js --commit   # uploads
```

- If it says the sign-in is read-only or has insufficient scopes, run
  `gcloud auth application-default login --scopes=https://www.googleapis.com/auth/drive,https://www.googleapis.com/auth/cloud-platform`
  and sign in with the Google account that owns the flyer folders, then run it again.
- To put it somewhere else: `--parent-id=<Drive folder id>`.
- Running it again updates files with the same name; it does not make duplicates.
- Print the folder link it shows at the end.

## 8. Quality & Product tracker (/ng-quality) — go live
New page for the Global Quality Manager and Global Product Manager roles.
1. Deploy the security rules first: `npx firebase deploy --only firestore:rules`
   (adds the ng_qp_* collections; nothing else changes).
2. Deploy the morning reminder emails: `npx firebase deploy --only functions:scheduledNigeriaQualityReminders`
   (runs 08:00 Lagos; off switch: settings/nigeria_meeting_reminders.qualityRemindersEnabled = false)
2b. Deploy the site: `npx vercel --prod`
3. Make sure task 2 (role assignment) has run, so Ozi has `global-quality-manager` and
   Oyewunmi has `quality-product-manager` in their nigeria_volunteers profile. Without the role
   the page shows "This page is for two roles".
4. Check: open prayercityhtx.com/ng-quality signed in as a coordinator, log a test flyer review,
   approve it, and confirm the program shows the flyer as approved. Then remove the test
   through the Firebase console (only coordinators can delete).

## 9. Training videos on the tracker's How to page

The tracker (/ng-quality) now has More, then How to, with the Quality Manager video, the Product Manager video and the one-minute overview. Each plays from `videos/ng-quality/`. The poster images are already there. Until a video file is added, its card says "This video is being added. Check back soon."

1. Open each video in Claude and use the download arrow (Export) to save an MP4.
2. Save them into `videos/ng-quality/` with exactly these names:
   - `quality-manager-training.mp4`
   - `product-manager-training.mp4`
   - `tracker-overview.mp4`
3. Deploy with task 8 (`npx vercel --prod`). Script versions are already bumped (css `v=20261224c`, js `v=20261224f`).

## 10. New member videos on each unit's hub card

Each unit card under My units on the hub (ddbs-nig.html) now has a "New member video" section. It plays from `videos/units/`. The poster images are already there. Until a video file is added, the card says "This video is being added. Check back soon." Families and the two quality roles have no video, so the section doesn't show for them. Groups 1 to 6 share one Small Groups video.

1. Open each video in Claude and use the download arrow (Export) to save an MP4. They are in the "DDBS Nigeria Documentation" folder on the Artifacts page, each titled "<unit>: onboarding video".
2. Find them in Downloads by length (all between 3 and 5 minutes; 13 files) and title, and save them into `videos/units/` with exactly these names:
   - `moderators-presenters-onboarding.mp4` (Moderators & Presenters, about 4:34)
   - `bible-study-onboarding.mp4` (Bible Study, about 4:10)
   - `prayer-onboarding.mp4` (Prayer, about 4:16)
   - `welcome-hospitality-onboarding.mp4` (Welcome & Hospitality, about 4:11)
   - `growth-retention-onboarding.mp4` (Growth & Retention, about 4:39)
   - `choir-onboarding.mp4` (Choir, about 3:56)
   - `creative-onboarding.mp4` (Creative, about 4:11)
   - `media-onboarding.mp4` (Media, about 4:07)
   - `communications-social-onboarding.mp4` (Communications & Social Media, about 3:25)
   - `small-groups-onboarding.mp4` (Small Groups 1 to 6, about 3:48)
   - `workers-coordinator-onboarding.mp4` (Workers Coordinator, about 3:21)
   - `internal-leaders-onboarding.mp4` (Internal Leaders Meeting, about 4:03)
   - `family-leaders-onboarding.mp4` (Family Leaders, about 4:37). This one shows inside the "Your role as family leader" guide on Home and My members, which only family leaders see.
3. For each file run `ffmpeg -i in.mp4 -c copy -movflags +faststart out.mp4` so it starts playing quickly. If any file is over 100 MB, re-encode it instead: `-c:v libx264 -crf 26 -preset veryfast -c:a aac -b:a 128k -movflags +faststart`.
4. Deploy with `npx vercel --prod`. Versions are already bumped (nigeria-boot.js `v=20261225a`, nigeria-dashboard.js `v=20261225a`, nigeria-refresh.css `v=20261224a`).
5. Check: sign in to the hub, open My units, open "New member video" and press play.
