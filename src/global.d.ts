import type { RiotSwitcherAPI } from '../electron/preload';

declare global {
  interface Window {
    riotSwitcher: RiotSwitcherAPI;
  }
}

export {};
