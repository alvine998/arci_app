import { Linking, NativeModules, Platform, Settings } from 'react-native';

// Use an HTTPS API origin here when packaging a standalone mobile build.
const hostedApiOrigin = 'https://api.arci.institute';
const metroHost = /^https?:\/\/(\[[^\]]+\]|[^:/]+)/.exec(
  NativeModules.SourceCode?.scriptURL ?? '',
)?.[1];
const fallbackHost = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

export const apiOrigin =
  hostedApiOrigin || `http://${metroHost || fallbackHost}:3000`;
type Preferences = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

const iosPreferences: Preferences = {
  async getItem(key) {
    const value = Settings.get(key);
    return typeof value === 'string' ? value : null;
  },
  async setItem(key, value) {
    Settings.set({ [key]: value });
  },
  async removeItem(key) {
    Settings.set({ [key]: null });
  },
};

export const tokenStorage: Preferences =
  Platform.OS === 'ios' ? iosPreferences : NativeModules.ArciPreferences;
export const canConfigureServer =
  !hostedApiOrigin && Platform.OS === 'android' && !__DEV__;
export const mainLogo = require('../assets/arci-main-logo.png');
export const secondaryLogo = require('../assets/arci-logo.png');
export const heroArt = require('../assets/survey-hero.jpg');

export function prepareGoogleWindow() {
  return { open: (url: string) => Linking.openURL(url), close: () => {} };
}
