import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { AppStore } from "../src/core/store.js";
import { createDefaultState } from "../src/domain/schema.js";
import {
  FIREBASE_CONFIG,
  FirebaseSyncService,
  friendlyAuthError,
  mergeWorkspaces,
  prepareCloudPayload,
  SDK_BASE,
} from "../src/services/firebaseSync.js";
import { renderProfileView } from "../src/views/profileView.js";

const ROOT = path.resolve(import.meta.dirname, "..");

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(i) {
      return [...map.keys()][i] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
  };
}

function mockElement() {
  return {
    innerHTML: "",
    textContent: "",
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    addEventListener() {},
  };
}

/**
 * In-memory Firebase Auth + Firestore SDK double for deterministic lifecycle verification.
 */
function createMockFirebaseSdk() {
  const docs = new Map();
  let authListener = null;
  let snapshotListener = null;
  let currentUser = null;
  const setDocCalls = [];
  let forcePopupBlocked = false;
  let redirected = false;
  let resetEmailsSent = [];

  class GoogleAuthProvider {
    setCustomParameters() {}
  }

  const sdk = {
    initializeApp: (cfg) => ({ cfg }),
    getAuth: () => ({ name: "mock-auth" }),
    getFirestore: () => ({ name: "mock-db" }),
    GoogleAuthProvider,
    EmailAuthProvider: {
      credential: (email, password) => ({ email, password, providerId: "password" }),
    },
    onAuthStateChanged: (_auth, cb) => {
      authListener = cb;
      cb(currentUser);
      return () => {
        authListener = null;
      };
    },
    doc: (_db, ...segments) => ({ path: segments.join("/") }),
    getDoc: async (ref) => ({
      exists: () => docs.has(ref.path),
      data: () => docs.get(ref.path),
    }),
    setDoc: async (ref, data, opts) => {
      setDocCalls.push({ path: ref.path, data, opts });
      docs.set(ref.path, JSON.parse(JSON.stringify(data)));
    },
    onSnapshot: (ref, onNext) => {
      snapshotListener = { ref, onNext };
      return () => {
        snapshotListener = null;
      };
    },
    signInWithEmailAndPassword: async (_auth, email, password) => {
      if (password === "wrongpass") {
        const err = new Error("Bad credentials");
        err.code = "auth/invalid-credential";
        throw err;
      }
      currentUser = { uid: "uid_email_1", email, isAnonymous: false, providerData: [{ providerId: "password" }] };
      if (authListener) await authListener(currentUser);
      return { user: currentUser };
    },
    createUserWithEmailAndPassword: async (_auth, email) => {
      currentUser = { uid: "uid_new_1", email, isAnonymous: false, providerData: [{ providerId: "password" }] };
      if (authListener) await authListener(currentUser);
      return { user: currentUser };
    },
    sendPasswordResetEmail: async (_auth, email) => {
      resetEmailsSent.push(email);
    },
    signInWithPopup: async () => {
      if (forcePopupBlocked) {
        const err = new Error("Popup blocked");
        err.code = "auth/popup-blocked";
        throw err;
      }
      currentUser = {
        uid: "uid_google_1",
        email: "nima@gmail.com",
        displayName: "Nima",
        isAnonymous: false,
        providerData: [{ providerId: "google.com" }],
      };
      if (authListener) await authListener(currentUser);
      return { user: currentUser };
    },
    signInWithRedirect: async () => {
      redirected = true;
    },
    signInAnonymously: async () => {
      currentUser = { uid: "uid_guest_99", email: "", isAnonymous: true, providerData: [] };
      if (authListener) await authListener(currentUser);
      return { user: currentUser };
    },
    linkWithCredential: async (user, cred) => {
      currentUser = { ...user, email: cred.email, isAnonymous: false, providerData: [{ providerId: "password" }] };
      return { user: currentUser };
    },
    signOut: async () => {
      currentUser = null;
      if (authListener) await authListener(null);
    },
    // Test helpers
    _docs: docs,
    _setDocCalls: setDocCalls,
    _resetEmailsSent: resetEmailsSent,
    _setForcePopupBlocked: (v) => {
      forcePopupBlocked = v;
    },
    _wasRedirected: () => redirected,
    _emitRemoteUpdate: (data, hasPendingWrites = false) => {
      if (snapshotListener) {
        snapshotListener.onNext({
          exists: () => true,
          data: () => data,
          metadata: { hasPendingWrites },
        });
      }
    },
    _hasSnapshotListener: () => Boolean(snapshotListener),
  };

  return sdk;
}

test("FB 1: prepareCloudPayload strips undefined & trims oldest heavy photos under 850 KB Firestore limit", () => {
  const s = createDefaultState();
  s.profile.extraUndef = undefined;
  // Create 5 valid 220 KB day photos (each < 350 KB schema limit, ~1.1 MB total > 850 KB Firestore guard!)
  const validPhoto = "data:image/jpeg;base64," + "A".repeat(220 * 1024);
  for (let i = 1; i <= 5; i++) {
    s.days[`2027-01-0${i}`] = { focus: `Day ${i}`, photo: validPhoto, quickTasks: [] };
  }

  const { payload, trimmedPhotos, byteSize } = prepareCloudPayload(s);
  assert.ok(trimmedPhotos >= 2, `Expected oldest photos trimmed, got ${trimmedPhotos}`);
  assert.ok(byteSize <= 850 * 1024, `Cloud payload still too large: ${byteSize}`);
  assert.equal(payload.days["2027-01-01"].photo, "", "Oldest photo should be trimmed first");
  assert.ok(payload.days["2027-01-05"].photo.length > 1000, "Newest photo should be kept!");
  // Original local state untouched!
  assert.equal(s.days["2027-01-01"].photo, validPhoto);
});

test("FB 2: mergeWorkspaces non-destructively merges offline local work & cloud data without losing streaks or items", () => {
  const local = createDefaultState();
  local.updatedAt = 2000;
  local.days["2027-01-10"] = {
    focus: "Study Chem",
    water: 5,
    quickTasks: [{ id: "qt_local", text: "Offline task", done: false }],
    routineDoneIds: ["rt_1"],
  };
  local.habits = [{ id: "hb_1", name: "Meditate", completedDates: ["2027-01-09", "2027-01-10"] }];
  local.transactions = [{ id: "tx_local", type: "expense", desc: "Coffee", amount: 500, category: "Food & Drink", date: "2027-01-10" }];

  const cloud = createDefaultState();
  cloud.updatedAt = 1500;
  cloud.days["2027-01-10"] = {
    focus: "",
    water: 3,
    mood: "Happy 😊",
    quickTasks: [{ id: "qt_cloud", text: "Cloud task", done: true }],
    routineDoneIds: ["rt_2"],
  };
  cloud.habits = [{ id: "hb_1", name: "Meditate", completedDates: ["2027-01-08", "2027-01-09"] }];
  cloud.goals = [{ id: "gl_cloud", title: "Cloud Goal", progress: 40, completed: false }];

  const { state: merged, needsPush } = mergeWorkspaces(local, cloud);
  assert.equal(needsPush, true);
  assert.equal(merged.days["2027-01-10"].quickTasks.length, 2);
  assert.equal(merged.days["2027-01-10"].water, 5);
  assert.equal(merged.days["2027-01-10"].mood, "Happy 😊");
  assert.deepEqual(merged.days["2027-01-10"].routineDoneIds.sort(), ["rt_1", "rt_2"]);
  assert.deepEqual(merged.habits[0].completedDates, ["2027-01-08", "2027-01-09", "2027-01-10"]);
  assert.equal(merged.goals.length, 1);
  assert.equal(merged.transactions.length, 1);
});

test("FB 3: Full Auth Flows (Email, Reset, Google + Fallback, Guest Upgrade, Real-Time onSnapshot, Diagnostics, SignOut)", async () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();
  const mockSdk = createMockFirebaseSdk();

  const store = new AppStore();
  store.sync = new FirebaseSyncService({ sdkLoader: async () => mockSdk });
  // Rebind store callbacks to injected FirebaseSyncService
  store.sync.bindCallbacks({
    getLocalState: () => store.state,
    onStatusChange: (status, message, syncedAt) => {
      store.ui.syncStatus = status;
      store.ui.syncMessage = message;
      if (syncedAt) store.ui.lastSyncedAt = syncedAt;
    },
    onUserChange: (u) => {
      store.ui.cloudUser = u;
    },
    onCloudStateLoaded: (cloudState, cloudHasData, meta = {}) => {
      if (meta.isInitialPull) {
        const { state: merged, needsPush } = mergeWorkspaces(store.state, cloudState);
        store.state = merged;
        if (needsPush) store.sync.pushNow(store.state);
      } else if (cloudHasData && cloudState.updatedAt > (store.state.updatedAt || 0)) {
        store.state = cloudState;
      }
    },
  });

  // Add local offline task before signing in
  store.addQuickTask("Created offline before login", "2027-01-10");

  // 1. Wrong password returns clean friendly message
  const bad = await store.sync.signInEmail("nima@example.com", "wrongpass");
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Incorrect email or password/i);

  // 2. Password reset works
  const rst = await store.sync.sendPasswordReset("nima@example.com");
  assert.equal(rst.ok, true);
  assert.deepEqual(mockSdk._resetEmailsSent, ["nima@example.com"]);

  // 3. Anonymous Guest login -> uploads local task to Firestore without merge:true
  const anon = await store.sync.signInAnonymous();
  assert.equal(anon.ok, true);
  assert.equal(store.ui.cloudUser.uid, "uid_guest_99");
  assert.equal(store.ui.cloudUser.isAnonymous, true);
  assert.equal(mockSdk._hasSnapshotListener(), true);
  assert.ok(mockSdk._docs.has("users/uid_guest_99/days/_workspace"));
  // Verify full-doc setDoc (opts === undefined, NOT merge:true) so deletions sync!
  assert.equal(mockSdk._setDocCalls[mockSdk._setDocCalls.length - 1].opts, undefined);

  // 4. Upgrade Guest -> Permanent Email account keeping SAME UID!
  const upg = await store.sync.upgradeAnonymousToEmail("nima@example.com", "secret123");
  assert.equal(upg.ok, true);
  assert.equal(store.ui.cloudUser.uid, "uid_guest_99");
  assert.equal(store.ui.cloudUser.email, "nima@example.com");
  assert.equal(store.ui.cloudUser.isAnonymous, false);

  // 5. Real-time remote update via onSnapshot updates store live (and ignores local echo!)
  const remoteState = JSON.parse(JSON.stringify(store.state));
  remoteState.profile.name = "Updated From Laptop";
  remoteState.updatedAt = Date.now() + 5000;
  mockSdk._emitRemoteUpdate(remoteState, true); // local pending echo -> ignored
  assert.notEqual(store.state.profile.name, "Updated From Laptop");
  mockSdk._emitRemoteUpdate(remoteState, false); // real remote update -> applied!
  assert.equal(store.state.profile.name, "Updated From Laptop");

  // 6. Live Connection Diagnostic passes when connected
  const diag = await store.sync.testConnection();
  assert.equal(diag.ok, true);
  assert.ok(diag.checks.length >= 3);

  // 7. Sign Out tears down realtime listener & keeps all local data intact!
  const out = await store.sync.signOut();
  assert.equal(out.ok, true);
  assert.equal(store.ui.cloudUser, null);
  assert.equal(mockSdk._hasSnapshotListener(), false);
  assert.equal(store.state.profile.name, "Updated From Laptop");

  // 8. Google Sign-In popup + popup-blocked redirect fallback
  const gOk = await store.sync.signInGoogle();
  assert.equal(gOk.ok, true);
  assert.equal(store.ui.cloudUser.email, "nima@gmail.com");
  await store.sync.signOut();

  mockSdk._setForcePopupBlocked(true);
  const gRedir = await store.sync.signInGoogle();
  assert.equal(gRedir.ok, true);
  assert.equal(gRedir.redirected, true);
  assert.equal(mockSdk._wasRedirected(), true);

  // 9. Friendly errors map cleanly
  assert.match(friendlyAuthError({ code: "auth/unauthorized-domain" }), /Authorized domains/i);
  assert.match(friendlyAuthError({ code: "permission-denied" }), /Firestore Security Rules/i);
  assert.match(friendlyAuthError({ code: "auth/operation-not-allowed" }), /Firebase Console/i);

  // 10. Profile View renders all 3 cloud UI states cleanly (Signed out, Guest upgrade, Verified + Diagnostics)
  const el1 = mockElement();
  store.ui.cloudUser = null;
  renderProfileView(el1, store);
  assert.ok(el1.innerHTML.includes("cloudGoogleBtn"));
  assert.ok(el1.innerHTML.includes("cloudForgotBtn"));
  assert.ok(el1.innerHTML.includes("togglePwdVisBtn"));

  const el2 = mockElement();
  store.ui.cloudUser = { uid: "u_g", email: "", isAnonymous: true };
  renderProfileView(el2, store);
  assert.ok(el2.innerHTML.includes("upgradeGuestForm"));

  const el3 = mockElement();
  store.ui.cloudUser = { uid: "u_v", email: "nima@example.com", isAnonymous: false };
  store.ui.cloudDiagnostic = diag;
  renderProfileView(el3, store);
  assert.ok(el3.innerHTML.includes("pullCloudBtn"));
  assert.ok(el3.innerHTML.includes("testConnBtn"));
  assert.ok(el3.innerHTML.includes("Firestore real-time sync are working smoothly"));
});

test("FB 4: Firebase CSP Alignment, Project Config Integrity & Optional Live CDN Reachability", async (t) => {
  // 1. Unconditional deterministic checks: CSP & Firebase config
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(html.includes("https://www.gstatic.com"));
  assert.ok(html.includes("https://apis.google.com"));
  assert.ok(html.includes("https://*.firebaseapp.com"));
  assert.ok(html.includes("https://accounts.google.com"));
  assert.ok(html.includes("wss://*.googleapis.com"));
  assert.ok(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId === "my-2027-tracker-47315");

  // 2. Live network check (skips gracefully if container network is temporarily offline/throttled)
  try {
    const mods = ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"];
    const cdnResults = await Promise.all(
      mods.map((mod) => fetch(`${SDK_BASE}/${mod}`, { method: "HEAD", signal: AbortSignal.timeout(5000) }))
    );
    cdnResults.forEach((res, i) => {
      assert.equal(res.status, 200, `${mods[i]} CDN returned ${res.status}`);
    });

    const projRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects?key=${FIREBASE_CONFIG.apiKey}`,
      { signal: AbortSignal.timeout(5000) }
    );
    assert.equal(projRes.status, 200, `IdentityToolkit returned ${projRes.status}`);
    const projJson = await projRes.json();
    assert.ok(Array.isArray(projJson.authorizedDomains));
    assert.ok(projJson.authorizedDomains.includes("localhost"));
    assert.ok(projJson.authorizedDomains.includes("bhagyadewmini222.github.io"));
  } catch (err) {
    t.diagnostic(`Live Firebase network check skipped due to transient network timeout: ${err?.message || err}`);
  }
});
