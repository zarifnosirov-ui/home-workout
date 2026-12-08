# Home Workout

One phone app for two people: each picks their own home-workout program, and you can see each other's progress and nudge each other to train.

- **Choose your program on first launch:** language (Русский / English), name, man/woman, then
  - **Calisthenics**: bodyweight strength, every other day, with or without daily **Kegel** exercises
  - **Postpartum recovery** (Мамин тонус): posture, belly and diastasis, pelvic floor, tone, following recovery phases
- **Together tab:** pair up with a 6-letter code, see your partner's week, streak and last workout, send a 👊 nudge or 👏 cheer, and get push notifications (setup: **[SETUP.md](SETUP.md)**)
- **Prizes:** promise your partner a reward (somoni and/or a dinner, a trip…) for N workouts by a date; the app tracks progress, notifies the giver when it's earned, and you mark it «handed over»
- **Phone app:** add it to the home screen once; it opens full screen and works with no internet
- **Your data stays on your phone.** Only a summary (which days you trained, streaks) is shared with your partner; body weight and measurements are never sent. Backups: Settings → Save backup

## Structure
| Path | What |
|---|---|
| `index.html` | Start screen: first-launch questions, then sends you to your program |
| `calisthenics/` | Calisthenics + Kegel program. Exercises in `program.js` (plan in [PROGRAM.md](PROGRAM.md)) |
| `postpartum/` | Postpartum program. Russian text in `app.js`, English in `en.js` |
| `rukhshona/` | Old address of «Мамин тонус», kept so an installed icon and its data keep working |
| `shared/` | Profile and language (`profile.js`), Together tab (`team.js`), sync (`sync.js`), Firebase settings (`firebase-config.js`), service worker (`sw-core.js`) |
| `firestore.rules`, `functions/` | Firebase access rules and the push-notification function |
| `tools/firebase-bundle/` | Builds `shared/vendor/firebase.js`; `rules-test.mjs` checks the access rules |

## Install on your phone
1. Open https://zarifnosirov-ui.github.io/home-workout/ in **Safari** (iPhone) or **Chrome** (Android).
2. iPhone: **Share ⎙ → Add to Home Screen**. Android: **⋮ → Install app**.
3. Open it from the home screen icon from now on.

## Backups
Settings → **Save backup** saves a `.json` file. Choose **Save to Files → iCloud Drive** (or AirDrop it to your Mac).
To move to a new phone: install the app there, then Settings → **Restore from backup**.
