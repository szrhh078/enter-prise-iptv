"use client";

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import {
  getFirestore,
  type Firestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";
import { getAnalytics, isSupported, type Analytics, logEvent } from "firebase/analytics";

const firebaseConfig = {
  apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY!,
  authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN!,
  projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
  storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
  appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID!,
  measurementId:     process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

/* ── App ──────────────────────────────────────────────────────────────────── */
export const firebaseApp: FirebaseApp =
  getApps().length ? getApp() : initializeApp(firebaseConfig);

/* ── Auth ─────────────────────────────────────────────────────────────────── */
export const auth: Auth = getAuth(firebaseApp);

/* ── Firestore (multi-tab persistent cache for offline catalog) ───────────── */
let _db: Firestore | null = null;
export function getDb(): Firestore {
  if (_db) return _db;
  try {
    _db = initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    _db = getFirestore(firebaseApp);
  }
  return _db;
}

/* ── Storage ──────────────────────────────────────────────────────────────── */
export const storage: FirebaseStorage = getStorage(firebaseApp);

/* ── Analytics ────────────────────────────────────────────────────────────── */
let _analytics: Analytics | null = null;

/**
 * Returns a Firebase Analytics instance, or null when running server-side
 * or in environments where analytics is blocked (privacy mode, Firefox tracking
 * protection, etc.).  Always async-safe to call — never throws.
 */
export async function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined") return null;
  if (_analytics) return _analytics;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    _analytics = getAnalytics(firebaseApp);
    return _analytics;
  } catch {
    return null;
  }
}

/**
 * Fire-and-forget analytics event helper.
 * Wraps logEvent so callers never have to await or handle the isSupported check.
 *
 *   track("channel_play", { channel_id: "abc", engine: "hls.js" });
 */
export function track(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  getFirebaseAnalytics().then((analytics) => {
    if (!analytics) return;
    logEvent(analytics, eventName, params);
  });
}
