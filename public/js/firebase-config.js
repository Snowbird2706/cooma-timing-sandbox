// public/js/firebase-config.js
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "cooma-timing-sandbox.firebaseapp.com",
  projectId: "cooma-timing-sandbox",
  storageBucket: "cooma-timing-sandbox.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Declare db globally
const db = firebase.firestore();