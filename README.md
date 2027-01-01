# Stacks

Personal task boards with live sync between iPhone and Mac. Static app (GitHub Pages) + Firebase (Auth + Firestore with offline cache).

- **Views:** Today / Upcoming, Focus (Easy · Medium · Big effort), Boards (kanban on desktop, swipeable on phone), Log (history), Recurring
- **Quick add:** `call bank fri #business !high 10m` → due Friday, board Business, high priority, easy effort
- **Phone:** swipe right = done, left = snooze 1 day
- **Desktop:** drag cards between boards · keys: `N` new, `/` search, `1–6` views

## Setup
1. Firebase console → project → Authentication → enable **Email/Password**.
2. Firestore → create database → Rules → paste `firestore.rules` → Publish.
3. Project settings → Web app → copy config into `config.js`.
4. GitHub → Settings → Pages → Deploy from branch `main`, folder `/ (root)`.
5. Open `https://<user>.github.io/stacks/`, create your account, then Settings → Import → `stacks-export.json`.

Install: iPhone Safari → Share → Add to Home Screen. Mac Safari → File → Add to Dock (or Chrome → Install).
