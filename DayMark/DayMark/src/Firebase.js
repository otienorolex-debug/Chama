import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyBhuiXR9Og4iYMBqiJhHMpoInriTbC3E2Q",
  authDomain: "daymark-b5e96.firebaseapp.com",
  projectId: "daymark-b5e96",
  storageBucket: "daymark-b5e96.firebasestorage.app",
  messagingSenderId: "659978901862",
  appId: "1:659978901862:web:1211ee0bde7684986dd0a7",
  measurementId: "G-Z8DVGQZLVQ"
};
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();