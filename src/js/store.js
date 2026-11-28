// 저장소 생성: 방마다 새 P2P 저장소를 사용합니다
import { P2PStore } from './store-p2p.js';

export function createStore() {
  return new P2PStore();
}
