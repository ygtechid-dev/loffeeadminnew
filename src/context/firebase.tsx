import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getStorage } from "firebase/storage"; // Tambahkan import untuk Firebase Storage

const firebaseConfig = {
  apiKey: "AIzaSyCq2xuMGEmnNWqTPZZxQFOu4C3qMS27-fU",
  authDomain: "loffee-staging.firebaseapp.com",
  databaseURL: "https://loffee-staging-default-rtdb.firebaseio.com",
  projectId: "loffee-staging",
  storageBucket: "loffee-staging.appspot.com",
  messagingSenderId: "1031902518089",
  appId: "1:1031902518089:web:d9b5de8c31f96b49dd1898"
};

const app = initializeApp(firebaseConfig);
export const database = getDatabase(app);
export const storage = getStorage(app); // Tambahkan ekspor untuk Firebase Storage
