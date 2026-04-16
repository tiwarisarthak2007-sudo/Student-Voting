// firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCkJW9Yybr1H3oscCNKxuE0wupdYUS1igA",
  authDomain: "student-voting-4b0f3.firebaseapp.com",
  projectId: "student-voting-4b0f3",
  storageBucket: "student-voting-4b0f3.firebasestorage.app",
  messagingSenderId: "663032234647",
  appId: "1:663032234647:web:fba2819635470047b71fd2",
  measurementId: "G-R78KDFVWLF"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

export { db, auth };
