# Student Voting System

A pure static web app for student voting, powered by Firebase and Chart.js.

## Architecture Highlights
- **Vanilla JS & HTML/CSS**: No build tools, no React, runs entirely and securely in the browser.
- **Dynamic Glassmorphic UI**: High-end styling matching modern design standards.
- **Firebase**: Firestore for real-time data, Authentication for secure role-based access.
- **Chart.js**: Real-time result visualization.
- **GitHub Pages**: Fully deployable directly from a repository.

## Deployment Instructions

### 1. Fork/Clone the Repository
Clone this repository to your local machine or fork it directly on GitHub.

### 2. Configure Firebase
1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
2. Enable **Firestore Database** and **Authentication**.
3. Under Authentication > Sign-in Method, enable **Email/Password** (for Admins) and **Google** (for Students). Ensure you configure the OAuth consent screen if prompted.
4. Under Project Settings, create a web app and find your Firebase configuration object.
5. Open the `firebase-config.js` file at the root of the project and replace the placeholder values with your actual project credentials.

### 3. Deploy Firestore Rules
Go to the **Rules** tab of your Firestore Database and exactly paste the contents of `firestore.rules` found in the root of this repository. This securely enforces that **students can only vote once**, and **only admins can manage elections**.

### 4. Create an Admin User
Since the admin portal strictly requires admin verification by the Firebase rules, you must set an overarching admin manually:
1. In the Firebase Console, go to **Authentication** and add a user (e.g., `admin@university.edu`).
2. Copy the **UID** of this new user.
3. Go to **Firestore Database** and create a root collection named `admins`.
4. Create a new document in the `admins` collection where the **Document ID** is exactly the UID you copied. Leave the document fields blank (or add arbitrary data like `{ role: 'admin' }`). This registers the user as an Admin in the backend.

### 5. Enable GitHub Pages
Because the application strictly uses CDN dependencies and ES Modules (no Node servers or bundlers), it is 100% compatible with GitHub Pages out of the box.
1. Push your changes (including the updated `firebase-config.js`) to your GitHub repository.
2. Go to **Settings > Pages** in your repository.
3. Select the `main` branch and `/ (root)` folder, then click Save.
4. Your student portal will be live at `https://<username>.github.io/<repo-name>/`.
5. Your admin dashboard will be live at `https://<username>.github.io/<repo-name>/admin/`.

## Live Local Testing
To test locally, you can use any basic HTTP server. For example:
- **Python**: `python -m http.server 8000`
- **Node**: `npx serve .`
- **VS Code**: Use the *Live Server* extension.

*Note: Accessing the `index.html` file directly via the `file://` protocol will result in CORS errors because Firebase and ES Modules (`type="module"`) require a running HTTP server.*
