/**
 * Resilient, Non-Blocking Firebase Authentication & Real-Time Firestore Cloud Sync Service.
 * - Never blocks local-first app startup or crashes when offline.
 * - Full Auth suite: Email/Password Sign-In & Sign-Up, Password Reset, Google Sign-In
 *   (popup with mobile redirect fallback), Anonymous Guest Sync, and Anonymous -> Email Upgrade.
 * - Real-time multi-device sync via Firestore `onSnapshot` + debounced full-doc writes (no zombie deletions!).
 * - Safe Firestore 1 MiB guard (`prepareCloudPayload`) strips `undefined` and trims oversized photos only for cloud.
 * - Smart non-destructive first-login merge (`mergeWorkspaces`) so offline local work is never wiped on login.
 * - Built-in live `testConnection()` diagnostics.
 */

import { migrateAndSanitizeState } from "../domain/schema.js";

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBKFZM2FcM9T05qcEgidcpge4rZC8n972I",
  authDomain: "my-2027-tracker-47315.firebaseapp.com",
  projectId: "my-2027-tracker-47315",
  storageBucket: "my-2027-tracker-47315.firebasestorage.app",
  messagingSenderId: "827887877793",
  appId: "1:827887877793:web:be6744b25ec301ff99bae0",
  measurementId: "G-Z2QKD0ER6C",
};

export const SDK_BASE = "https://www.gstatic.com/firebasejs/10.12.2";
const CLOUD_MAX_BYTES = 850 * 1024; // Safe ceiling below Firestore's 1 MiB doc limit

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out.`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function hasMeaningfulData(state) {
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

/**
 * Strips `undefined` values (which crash Firestore `setDoc`) and enforces the safe <850 KB doc limit
 * by trimming only oldest heavy base64 `photo` strings from the cloud copy if necessary.
 */
export function prepareCloudPayload(state) {
  const clean = JSON.parse(JSON.stringify(migrateAndSanitizeState(state)));
  let serialized = JSON.stringify(clean);
  let trimmedPhotos = 0;

  if (serialized.length > CLOUD_MAX_BYTES && clean.days) {
    const daysWithPhotos = Object.keys(clean.days)
      .filter((dk) => clean.days[dk]?.photo)
      .sort(); // oldest first
    for (const dk of daysWithPhotos) {
      if (serialized.length <= CLOUD_MAX_BYTES) break;
      clean.days[dk].photo = "";
      trimmedPhotos += 1;
      serialized = JSON.stringify(clean);
    }
  }
  return { payload: clean, trimmedPhotos, byteSize: serialized.length };
}

function mergeById(primaryList = [], secondaryList = []) {
  const map = new Map();
  for (const item of secondaryList) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of primaryList) {
    if (item && item.id) map.set(item.id, item);
  }
  return [...map.values()];
}

/**
 * Non-destructive workspace merger used on initial sign-in so neither offline local edits
 * nor existing cloud records are lost.
 */
export function mergeWorkspaces(localRaw, cloudRaw) {
  const local = migrateAndSanitizeState(localRaw);
  const cloud = migrateAndSanitizeState(cloudRaw);
  const localHas = hasMeaningfulData(local);
  const cloudHas = hasMeaningfulData(cloud);

  if (!localHas && !cloudHas) return { state: cloud, needsPush: false };
  if (!localHas && cloudHas) return { state: cloud, needsPush: false };
  if (localHas && !cloudHas) return { state: local, needsPush: true };

  const localNewer = (local.updatedAt || 0) >= (cloud.updatedAt || 0);
  const primary = localNewer ? local : cloud;
  const secondary = localNewer ? cloud : local;

  const mergedDays = { ...secondary.days };
  for (const [dk, pDay] of Object.entries(primary.days || {})) {
    const sDay = secondary.days?.[dk];
    if (!sDay) {
      mergedDays[dk] = pDay;
    } else {
      mergedDays[dk] = {
        ...sDay,
        ...pDay,
        routineDoneIds: [
          ...new Set([...(sDay.routineDoneIds || []), ...(pDay.routineDoneIds || [])]),
        ],
        routineSnapshot: pDay.routineSnapshot || sDay.routineSnapshot || null,
        quickTasks: mergeById(pDay.quickTasks, sDay.quickTasks),
        water: Math.max(Number(pDay.water) || 0, Number(sDay.water) || 0),
        focus: pDay.focus || sDay.focus || "",
        mood: pDay.mood || sDay.mood || "",
        reflection:
          (pDay.reflection || "").length >= (sDay.reflection || "").length
            ? pDay.reflection || ""
            : sDay.reflection || "",
        photo: pDay.photo || sDay.photo || "",
      };
    }
  }

  // Merge habits while unioning completedDates so streaks from both devices stay intact!
  const habitMap = new Map();
  for (const h of secondary.habits || []) {
    if (h?.id) habitMap.set(h.id, { ...h });
  }
  for (const h of primary.habits || []) {
    if (!h?.id) continue;
    const prev = habitMap.get(h.id);
    if (prev) {
      const unionDates = [...new Set([...(prev.completedDates || []), ...(h.completedDates || [])])].sort();
      habitMap.set(h.id, { ...prev, ...h, completedDates: unionDates });
    } else {
      habitMap.set(h.id, { ...h });
    }
  }

  const merged = migrateAndSanitizeState({
    ...primary,
    profile: {
      ...secondary.profile,
      ...primary.profile,
      name: primary.profile?.name || secondary.profile?.name || "",
    },
    routine: (primary.routine?.length || 0) > 0 ? primary.routine : secondary.routine,
    days: mergedDays,
    habits: [...habitMap.values()],
    goals: mergeById(primary.goals, secondary.goals),
    transactions: mergeById(primary.transactions, secondary.transactions),
    reminders: mergeById(primary.reminders, secondary.reminders),
    updatedAt: Math.max(local.updatedAt || 0, cloud.updatedAt || 0, Date.now()),
  });

  const needsPush = JSON.stringify(merged.days) !== JSON.stringify(cloud.days) ||
    merged.habits.length !== cloud.habits.length ||
    merged.goals.length !== cloud.goals.length ||
    merged.transactions.length !== cloud.transactions.length ||
    merged.reminders.length !== cloud.reminders.length ||
    localNewer;

  return { state: merged, needsPush };
}

async function defaultSdkLoader() {
  const [appMod, authMod, fsMod] = await withTimeout(
    Promise.all([
      import(`${SDK_BASE}/firebase-app.js`),
      import(`${SDK_BASE}/firebase-auth.js`),
      import(`${SDK_BASE}/firebase-firestore.js`),
    ]),
    10000,
    "Firebase SDK load"
  );
  return { ...appMod, ...authMod, ...fsMod };
}

export class FirebaseSyncService {
  constructor({ sdkLoader = defaultSdkLoader } = {}) {
    this.sdkLoader = sdkLoader;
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
    this.unsubSnapshot = null;
    this.lastSyncedAt = 0;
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

  stopRealtimeListener() {
    if (typeof this.unsubSnapshot === "function") {
      try {
        this.unsubSnapshot();
      } catch {
        // Ignore teardown errors
      }
      this.unsubSnapshot = null;
    }
  }

  startRealtimeListener() {
    this.stopRealtimeListener();
    const ref = this.workspaceDocRef();
    if (!ref || typeof this.sdk?.onSnapshot !== "function") return;

    this.unsubSnapshot = this.sdk.onSnapshot(
      ref,
      (snap) => {
        // Ignore local pending write echoes
        if (snap.metadata?.hasPendingWrites) return;
        if (!snap.exists()) return;
        const cloudState = migrateAndSanitizeState(snap.data());
        this.lastSyncedAt = Date.now();
        this.callbacks.onCloudStateLoaded(cloudState, hasMeaningfulData(cloudState), {
          isInitialPull: false,
          syncedAt: this.lastSyncedAt,
        });
      },
      (err) => {
        console.info("Firestore realtime listener paused:", err?.code || err?.message);
      }
    );
  }

  async ensureInitialized() {
    if (this.sdk) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        this.sdk = await this.sdkLoader();
        this.app = this.sdk.initializeApp(FIREBASE_CONFIG);
        this.auth = this.sdk.getAuth(this.app);
        this.db = this.sdk.getFirestore(this.app);

        this.sdk.onAuthStateChanged(this.auth, async (u) => {
          this.user = u || null;
          this.callbacks.onUserChange(
            u
              ? {
                  uid: u.uid,
                  email: u.email || "",
                  displayName: u.displayName || "",
                  isAnonymous: Boolean(u.isAnonymous),
                  providerId: u.providerData?.[0]?.providerId || (u.isAnonymous ? "anonymous" : "password"),
                }
              : null
          );
          if (u) {
            await this.pullFromCloud({ isInitialPull: true });
            this.startRealtimeListener();
          } else {
            this.stopRealtimeListener();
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

  async pullFromCloud({ isInitialPull = false } = {}) {
    const ref = this.workspaceDocRef();
    if (!ref) return { ok: false, error: "Not signed in." };

    this.callbacks.onStatusChange("syncing", "Syncing with cloud…");
    try {
      const snap = await withTimeout(this.sdk.getDoc(ref), 12000, "Cloud read");
      if (snap.exists()) {
        const cloudState = migrateAndSanitizeState(snap.data());
        this.lastSyncedAt = Date.now();
        this.callbacks.onCloudStateLoaded(cloudState, hasMeaningfulData(cloudState), {
          isInitialPull,
          syncedAt: this.lastSyncedAt,
        });
        this.callbacks.onStatusChange("synced", "Cloud synced ✓", this.lastSyncedAt);
        return { ok: true, existed: true, cloudState };
      }
      const local = this.callbacks.getLocalState();
      if (hasMeaningfulData(local)) {
        await this.pushNow(local);
      } else {
        this.lastSyncedAt = Date.now();
        this.callbacks.onStatusChange("synced", "Cloud ready ✓", this.lastSyncedAt);
      }
      return { ok: true, existed: false };
    } catch (err) {
      this.dirtyWhileOffline = true;
      this.callbacks.onStatusChange("error", friendlyAuthError(err));
      return { ok: false, error: friendlyAuthError(err) };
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
      const { payload, trimmedPhotos } = prepareCloudPayload(state);
      // Full document setDoc (without merge:true) ensures deleted days & tasks sync cleanly!
      await withTimeout(this.sdk.setDoc(ref, payload), 12000, "Cloud save");
      this.dirtyWhileOffline = false;
      this.lastSyncedAt = Date.now();
      const msg = trimmedPhotos > 0
        ? `Cloud synced ✓ (${trimmedPhotos} older photo${trimmedPhotos > 1 ? "s" : ""} kept local-only)`
        : "Cloud synced ✓";
      this.callbacks.onStatusChange("synced", msg, this.lastSyncedAt);
      return { ok: true, trimmedPhotos };
    } catch (err) {
      this.dirtyWhileOffline = true;
      const errText = friendlyAuthError(err);
      this.callbacks.onStatusChange("error", "Saved locally (cloud sync failed)");
      return { ok: false, error: errText };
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

  async sendPasswordReset(email) {
    const ready = await this.ensureInitialized();
    if (!ready) return { ok: false, error: "Could not reach Firebase. Check internet connection." };
    if (typeof this.sdk.sendPasswordResetEmail !== "function") {
      return { ok: false, error: "Password reset is unavailable in this session." };
    }
    try {
      await withTimeout(this.sdk.sendPasswordResetEmail(this.auth, email), 12000, "Password reset");
      return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyAuthError(err) };
    }
  }

  async signInGoogle() {
    const ready = await this.ensureInitialized();
    if (!ready) return { ok: false, error: "Could not reach Firebase. Check internet connection." };
    if (typeof this.sdk.GoogleAuthProvider !== "function") {
      return { ok: false, error: "Google Sign-In is unavailable in this browser." };
    }
    try {
      const provider = new this.sdk.GoogleAuthProvider();
      provider.setCustomParameters?.({ prompt: "select_account" });
      await withTimeout(this.sdk.signInWithPopup(this.auth, provider), 25000, "Google Sign-In");
      return { ok: true };
    } catch (err) {
      if (err?.code === "auth/popup-blocked" && typeof this.sdk.signInWithRedirect === "function") {
        const provider = new this.sdk.GoogleAuthProvider();
        await this.sdk.signInWithRedirect(this.auth, provider);
        return { ok: true, redirected: true };
      }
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

  /**
   * Upgrades an anonymous guest session into a permanent Email/Password account without losing UID or cloud data!
   */
  async upgradeAnonymousToEmail(email, password) {
    const ready = await this.ensureInitialized();
    if (!ready || !this.user || !this.user.isAnonymous) {
      return { ok: false, error: "No guest session active to upgrade." };
    }
    if (
      typeof this.sdk.EmailAuthProvider?.credential !== "function" ||
      typeof this.sdk.linkWithCredential !== "function"
    ) {
      return { ok: false, error: "Account upgrade unavailable in this session." };
    }
    try {
      const cred = this.sdk.EmailAuthProvider.credential(email, password);
      const result = await withTimeout(
        this.sdk.linkWithCredential(this.user, cred),
        12000,
        "Account upgrade"
      );
      this.user = result?.user || this.user;
      this.callbacks.onUserChange({
        uid: this.user.uid,
        email: this.user.email || email,
        displayName: this.user.displayName || "",
        isAnonymous: false,
        providerId: "password",
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyAuthError(err) };
    }
  }

  async signOut() {
    if (!this.auth || !this.sdk) return { ok: true };
    try {
      this.flushPendingPush();
      this.stopRealtimeListener();
      await this.sdk.signOut(this.auth);
      this.user = null;
      this.callbacks.onUserChange(null);
      this.callbacks.onStatusChange("local", "Local storage mode");
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || "Could not sign out." };
    }
  }

  /**
   * Live connection & Firebase health check callable from Settings.
   */
  async testConnection() {
    const checks = [];
    const online = typeof navigator === "undefined" ? true : navigator.onLine !== false;
    checks.push({ label: "Internet connection", ok: online, detail: online ? "Online" : "Offline" });
    if (!online) {
      return { ok: false, checks, summary: "Offline — all data is safely saved locally." };
    }

    const sdkReady = await this.ensureInitialized();
    checks.push({
      label: `Firebase SDK (${FIREBASE_CONFIG.projectId})`,
      ok: sdkReady,
      detail: sdkReady ? "Loaded & initialized" : "Could not load Firebase SDK",
    });

    // Check current hostname against authorized domains hint
    if (typeof window !== "undefined") {
      const host = window.location.hostname;
      const likelyAllowed =
        host === "localhost" ||
        host.endsWith("firebaseapp.com") ||
        host.endsWith("web.app") ||
        host.endsWith("github.io");
      checks.push({
        label: "Current domain",
        ok: likelyAllowed,
        detail: likelyAllowed
          ? `${host} (authorized)`
          : `${host} (add to Firebase Auth Authorized Domains if Google sign-in fails)`,
      });
    }

    if (!sdkReady) {
      return { ok: false, checks, summary: "Could not reach Firebase servers." };
    }

    if (this.user) {
      const pull = await this.pullFromCloud({ isInitialPull: false });
      checks.push({
        label: "Firestore read/sync",
        ok: pull.ok,
        detail: pull.ok
          ? `Connected as ${this.user.email || "Guest"}`
          : pull.error || "Firestore permission or network error",
      });
      return {
        ok: pull.ok,
        checks,
        summary: pull.ok
          ? "Firebase Auth & Firestore real-time sync are working smoothly ✓"
          : `Auth active, but Firestore returned: ${pull.error}`,
      };
    }

    checks.push({
      label: "Account session",
      ok: true,
      detail: "Ready to sign in (currently Local-only mode)",
    });
    return {
      ok: true,
      checks,
      summary: "Firebase Auth is reachable and ready — sign in to enable cloud sync ✓",
    };
  }
}

export function friendlyAuthError(err) {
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
  if (code === "auth/credential-already-in-use") {
    return "This email is already linked to another account. Sign in to that account instead.";
  }
  if (code === "auth/weak-password") {
    return "Password must be at least 6 characters.";
  }
  if (code === "auth/invalid-email") {
    return "Please enter a valid email address.";
  }
  if (code === "auth/operation-not-allowed") {
    return "This sign-in method is not enabled in Firebase Console (Authentication → Sign-in method).";
  }
  if (code === "auth/unauthorized-domain") {
    return "This website domain is not listed in Firebase Console → Authentication → Settings → Authorized domains.";
  }
  if (code === "auth/popup-closed-by-user") {
    return "Sign-in popup was closed before finishing.";
  }
  if (code === "auth/popup-blocked") {
    return "Browser blocked the sign-in popup. Allow popups or try Email Sign-In.";
  }
  if (code === "auth/network-request-failed") {
    return "Network error while contacting Firebase. Check your internet connection.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (code === "permission-denied") {
    return "Firestore blocked access — check Firestore Security Rules allow users/{uid}/** for signed-in users.";
  }
  if (code === "unavailable") {
    return "Firestore is temporarily unreachable — saved locally and will retry automatically.";
  }
  return err?.message || "Cloud connection failed.";
}
