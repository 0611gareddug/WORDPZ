// Firebase Realtime Database 저장소 (온라인 모드)
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getDatabase, ref, onValue, get, set, update, remove, push,
  runTransaction, onDisconnect, serverTimestamp,
} from 'firebase/database';

export class FirebaseStore {
  constructor(config) {
    this.mode = 'firebase';
    this.config = config;
    this.offset = 0;
    this.connected = false;
    this.connSubs = new Set();
  }
  async init() {
    const app = initializeApp(this.config);
    this.auth = getAuth(app);
    this.db = getDatabase(app);
    await new Promise((resolve, reject) => {
      const stop = onAuthStateChanged(this.auth, (u) => {
        if (u) { this.uid = u.uid; stop(); resolve(); }
      });
      signInAnonymously(this.auth).catch((e) => { stop(); reject(e); });
    });
    onValue(ref(this.db, '.info/serverTimeOffset'), (s) => { this.offset = s.val() || 0; });
    onValue(ref(this.db, '.info/connected'), (s) => {
      this.connected = !!s.val();
      for (const cb of this.connSubs) cb(this.connected);
    });
  }
  now() { return Date.now() + this.offset; }
  on(path, cb) {
    return onValue(ref(this.db, path), (s) => cb(s.val()), (e) => console.warn('listen', path, e.message));
  }
  async get(path) { return (await get(ref(this.db, path))).val(); }
  set(path, v) { return set(ref(this.db, path), v ?? null); }
  update(path, obj) { return update(ref(this.db, path), obj); }
  remove(path) { return remove(ref(this.db, path)); }
  async push(path, v) { const r = push(ref(this.db, path)); await set(r, v); return r.key; }
  async tx(path, fn) {
    const r = await runTransaction(ref(this.db, path), (cur) => fn(cur));
    return { committed: r.committed, value: r.snapshot.val() };
  }
  presence(path) {
    const pRef = ref(this.db, path);
    const apply = (ok) => {
      if (!ok) return;
      onDisconnect(pRef).update({ online: false, seen: serverTimestamp() }).then(() => {
        update(pRef, { online: true, seen: serverTimestamp() });
      });
    };
    this.connSubs.add(apply);
    apply(this.connected);
    return () => { this.connSubs.delete(apply); onDisconnect(pRef).cancel(); };
  }
  isOnline(p) { return !!(p && p.online); }
  onConnected(cb) { this.connSubs.add(cb); cb(this.connected); return () => this.connSubs.delete(cb); }
}
