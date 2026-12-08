import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBhqNazcl4OwZIV3QpYwVYZiarvfEWvcUQ",
  authDomain: "elif-sac.firebaseapp.com",
  projectId: "elif-sac",
  storageBucket: "elif-sac.firebasestorage.app",
  messagingSenderId: "929675768680",
  appId: "1:929675768680:web:48c0c8e3f2cd8a78a25cdd",
  measurementId: "G-JSYC7SB54E"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);