import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC1l5Ry31woTMzUTLYDM_ZMGlCUOR7gfmo",
  authDomain: "chamatrack-7caa9.firebaseapp.com",
  projectId: "chamatrack-7caa9",
  storageBucket: "chamatrack-7caa9.firebasestorage.app",
  messagingSenderId: "587360332454",
  appId: "1:587360332454:web:4e9fa5ec59a907c0c5e267",
  measurementId: "G-K89WV3627V",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
