import type { RiotSwitcherAPI } from './api/tauriBridge';

declare global {
  interface Window {
    riotSwitcher: RiotSwitcherAPI;
  }
}

export {};
