// 저장소 선택: firebase-config.js에 설정값이 있으면 온라인, 없으면 로컬 테스트 모드
import { LocalStore } from './store-local.js';

export async function createStore() {
  const cfg = window.HW_FIREBASE_CONFIG;
  const force = new URLSearchParams(location.search).get('mode');
  if (cfg && cfg.apiKey && cfg.databaseURL && force !== 'local') {
    const { FirebaseStore } = await import('./store-firebase.js');
    const s = new FirebaseStore(cfg);
    await s.init();
    return s;
  }
  const s = new LocalStore();
  await s.init();
  return s;
}
