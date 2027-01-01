/**
 * Resilient, non-blocking optional Firebase Cloud Sync service.
 * - Never blocks local app startup or crashes the UI when offline/unconfigured.
 * - Automatically recovers on network `online` / `offline` transitions.
 * - Flushes pending cloud writes on tab hide/unload.
 * - Uses timestamp-aware conflict resolution so empty docs never overwrite real data.
 */

import { migrateAndSanitizeState } from "../domain/schema.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBKFZM2FcM9T05qcEgidcpge4rZC8n972I",
  authDomain: "my-2027-tracker-47315.firebaseapp.com",
  projectId: "my-2027-tracker-47315",
  storageBucket: "my-2027-tracker-47315.firebasestorage.app",
  messagingSenderId: "827887877793",
  appId: "1:827887877793:web:be6744b25ec301ff99bae0",
  measurementId: "G-Z2QKD0ER6C",
};

const SDK_BASE = "https://www.gstatic.com/firebasejs/10.12.2";

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out.`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function hasMeaningfulData(state) {
  if (!state) return false;
  return (
    Boolean(state.profile?.name) ||
    (state.routine?.length || 0) > 0 ||
    Object.keys(state.days || {}).length > 0 ||
    (state.habits?.length || 0) > 0 ||
    (state.goals?.length || 0) > 0 ||
    (state.transactions?.length || 0) > 0 ||
    (state.reminders?.length || 0) > 0
  );
}

export class FirebaseSyncService {
  constructor() {
    this.sdk = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.initPromise = null;
    this.pushTimer = null;
    this.pendingState = null;
    this.dirtyWhileOffline = false;
    this.networkBound = false;
    this.callbacks = {
      getLocalState: () => null,
      onStatusChange: () => {},
      onUserChange: () => {},
      onCloudStateLoaded: () => {},
    };
  }

  bindCallbacks(callbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  bindNetworkLifecycle() {
    if (this.networkBound || typeof window === "undefined") return;
    this.networkBound = true;

    window.addEventListener("offline", () => {
      this.callbacks.onStatusChange("offline", "Offline — saved locally");
    });

    window.addEventListener("online", () => {
      if (this.user && this.dirtyWhileOffline) {
        const latest = this.callbacks.getLocalState();
        if (latest) this.pushNow(latest);
      } else if (!this.sdk) {
        this.ensureInitialized();
      } else if (this.user) {
        this.callbacks.onStatusChange("synced", "Cloud synced ✓");
      } else {
        this.callbacks.onStatusChange("local", "Local storage mode");
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        this.flushPendingPush();
      }
    });

    window.addEventListener("pagehide", () => {
      this.flushPendingPush();
    });
  }

  async ensureInitialized() {
    if (this.sdk) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const [appMod, authMod, fsMod] = await withTimeout(
          Promise.all([
            import(`${SDK_BASE}/firebase-app.js`),
            import(`${SDK_BASE}/firebase-auth.js`),
            import(`${SDK_BASE}/firebase-firestore.js`),
          ]),
          10000,
          "Firebase SDK load"
        );
        this.sdk = { ...appMod, ...authMod, ...fsMod };
        this.app = appMod.initializeApp(FIREBASE_CONFIG);
        this.auth = authMod.getAuth(this.app);
        this.db = fsMod.getFirestore(this.app);

        authMod.onAuthStateChanged(this.auth, async (u) => {
          this.user = u || null;
          this.callbacks.onUserChange(
            u
              ? {
                  uid: u.uid,
                  email: u.email || "",
                  isAnonymous: Boolean(u.isAnonymous),
                }
              : null
          );
          if (u) {
            await this.pullFromCloud();
          } else {
            this.callbacks.onStatusChange("local", "Local storage mode");
          }
        });
        return true;
      } catch (err) {
        this.initPromise = null;
        this.callbacks.onStatusChange("offline", "Offline — saved locally");
        console.info("Firebase unavailable; continuing in local-first mode:", err?.message);
        return false;
      }
    })();

    return this.initPromise;
  }

  startPassiveSync() {
    this.bindNetworkLifecycle();
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      this.callbacks.onStatusChange("offline", "Offline — saved locally");
      return;
    }
    this.ensureInitialized();
  }

  workspaceDocRef() {
    if (!this.user || !this.db || !this.sdk) return null;
    return this.sdk.doc(this.db, "users", this.user.uid, "days", "_workspace");
  }

  async pullFromCloud() {
    const ref = this.workspaceDocRef();
    if (!ref) return { ok: false, error: "Not signed in." };

    this.callbacks.onStatusChange("syncing", "Syncing with cloud…");
    try {
      const snap = await withTimeout(this.sdk.getDoc(ref), 12000, "Cloud read");
      if (snap.exists()) {
        const cloudState = migrateAndSanitizeState(snap.data());
        this.callbacks.onCloudStateLoaded(cloudState, hasMeaningfulData(cloudState));
        this.callbacks.onStatusChange("synced", "Cloud synced ✓");
        return { ok: true, existed: true, cloudState };
      }
      const local = this.callbacks.getLocalState();
      if (hasMeaningfulData(local)) {
        await this.pushNow(local);
      } else {
        this.callbacks.onStatusChange("synced", "Cloud ready ✓");
      }
      return { ok: true, existed: false };
    } catch (err) {
      this.dirtyWhileOffline = true;
      this.callbacks.onStatusChange("error", "Saved locally (cloud offline)");
      return { ok: false, error: err?.message || "Could not read cloud data." };
    }
  }

  schedulePush(state) {
    if (!this.user || !this.db) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      this.dirtyWhileOffline = true;
      this.callbacks.onStatusChange("offline", "Offline — saved locally");
      return;
    }
    this.pendingState = state;
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.callbacks.onStatusChange("syncing", "Saving to cloud…");
    this.pushTimer = setTimeout(() => {
      const toSend = this.pendingState;
      this.pendingState = null;
      this.pushTimer = null;
      if (toSend) this.pushNow(toSend);
    }, 800);
  }

  flushPendingPush() {
    if (this.pushTimer && this.pendingState) {
      clearTimeout(this.pushTimer);
      this.pushTimer = null;
      const toSend = this.pendingState;
      this.pendingState = null;
      this.pushNow(toSend);
    }
  }

  async pushNow(state) {
    if (this.pushTimer) {
      clearTimeout(this.pushTimer);
      this.pushTimer = null;
      this.pendingState = null;
    }
    const ref = this.workspaceDocRef();
    if (!ref) return { ok: false, error: "Not signed in." };

    this.callbacks.onStatusChange("syncing", "Syncing…");
    try {
      await withTimeout(this.sdk.setDoc(ref, state, { merge: true }), 12000, "Cloud save");
      this.dirtyWhileOffline = false;
      this.callbacks.onStatusChange("synced", "Cloud synced ✓");
      return { ok: true };
    } catch (err) {
      this.dirtyWhileOffline = true;
      this.callbacks.onStatusChange("error", "Saved locally (cloud sync failed)");
      return { ok: false, error: err?.message || "Could not save to cloud." };
    }
  }

  async signInEmail(email, password) {
    const ready = await this.ensureInitialized();
    if (!ready) return { ok: false, error: "Could not reach Firebase. Check internet connection." };
    try {
      await withTimeout(
        this.sdk.signInWithEmailAndPassword(this.auth, email, password),
        12000,
        "Sign in"
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyAuthError(err) };
    }
  }

  async signUpEmail(email, password) {
    const ready = await this.ensureInitialized();
    if (!ready) return { ok: false, error: "Could not reach Firebase. Check internet connection." };
    try {
      await withTimeout(
        this.sdk.createUserWithEmailAndPassword(this.auth, email, password),
        12000,
        "Account creation"
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyAuthError(err) };
    }
  }

  async signInAnonymous() {
    const ready = await this.ensureInitialized();
    if (!ready) return { ok: false, error: "Could not reach Firebase. Check internet connection." };
    try {
      await withTimeout(this.sdk.signInAnonymously(this.auth), 12000, "Anonymous sign-in");
      return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyAuthError(err) };
    }
  }

  async signOut() {
    if (!this.auth || !this.sdk) return { ok: true };
    try {
      this.flushPendingPush();
      await this.sdk.signOut(this.auth);
      this.callbacks.onStatusChange("local", "Local storage mode");
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || "Could not sign out." };
    }
  }
}

function friendlyAuthError(err) {
  const code = err?.code || "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  ) {
    return "Incorrect email or password.";
  }
  if (code === "auth/email-already-in-use") {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (code === "auth/weak-password") {
    return "Password must be at least 6 characters.";
  }
  if (code === "auth/invalid-email") {
    return "Please enter a valid email address.";
  }
  if (code === "auth/operation-not-allowed") {
    return "This sign-in method is disabled in Firebase Console.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many attempts. Please wait a moment and try again.";
  }
  return err?.message || "Authentication failed.";
}
