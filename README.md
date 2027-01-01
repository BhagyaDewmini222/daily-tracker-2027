# 🐈‍⬛ MY 2027 — Black Cat Dashboard

A personal 2027 life tracker designed to help organize daily routines, build habits, track goals, and reflect on progress — one day at a time.

## ✨ Features

- **Home Dashboard** — Daily focus, timetable, checklist, and daily progress.
- **Calendar** — Browse dates and review daily activity.
- **Progress** — Weekly activity overview and yearly progress.
- **Goals** — Create and manage personal goals with optional deadlines.
- **Habits** — Track habits and daily streaks.
- **Journal** — Save daily thoughts and reflections.
- **Mood Tracker** — Record moods and view monthly mood history.
- **Money Tracker** — Record income, expenses, and balance.
- **Reminders** — Create reminders and enable browser notifications.
- **Profile & Backup** — Set a display name and export/import JSON backups.
- **Weather** — Optionally load local weather using device location.

## 🛠️ Built With

- HTML
- CSS
- JavaScript (ES modules)
- Firebase Authentication (anonymous sign-in)
- Cloud Firestore
- Open-Meteo weather API

## 🚀 Live Website

[Open MY 2027 Tracker](https://bhagyadewmini222.github.io/daily-tracker-2027/)

## 📁 Project Structure

```text
daily-tracker-2027/
├── index.html
└── README.md
```

## ⚙️ Run Locally

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. For Firebase authentication and cloud features, configure the Firebase project and authorized domains correctly.

## ☁️ Firebase Setup

This project uses Firebase Authentication and Cloud Firestore.

1. Create or select a Firebase project.
2. Enable **Anonymous** sign-in in Authentication.
3. Create a Cloud Firestore database.
4. Add the website domain to Firebase Authentication's authorized domains.
5. Configure Firestore rules so each authenticated user can access only their own data.

Example Firestore rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/days/{dayId} {
      allow read, write: if request.auth != null
                         && request.auth.uid == userId;
    }
  }
}
```

## 🤝 Contributions

Contributions and suggestions are welcome.

1. Fork the repository or ask the repository owner for collaborator access.
2. Create a branch for your changes.
3. Make and test your changes.
4. Submit a pull request, or share your changes with the repository owner.

Please avoid committing private credentials, personal data, or backup files.

## 📝 Notes

- Weather access requires location permission and an internet connection.
- Browser notifications may require permission and generally work only while the website is open.
- Anonymous Firebase accounts are tied to their authentication identity. Clearing browser/site data may make an anonymous account difficult to recover. Export a JSON backup regularly.

---

Made with 🖤 for a more organized 2027.
