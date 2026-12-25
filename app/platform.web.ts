import main from '../assets/arci-main-logo.png';
import secondary from '../assets/arci-logo.png';
import illustration from '../assets/survey-hero.jpg';

export const apiOrigin = 'https://api.arci.institute';
export const canConfigureServer = false;
export const mainLogo = { uri: main };
export const secondaryLogo = { uri: secondary };
export const heroArt = { uri: illustration };
export const tokenStorage = {
  async getItem(key: string) {
    return localStorage.getItem(key);
  },
  async setItem(key: string, value: string) {
    localStorage.setItem(key, value);
  },
  async removeItem(key: string) {
    localStorage.removeItem(key);
  },
};

export function prepareGoogleWindow() {
  const popup = window.open(
    'about:blank',
    '_blank',
    'popup,width=500,height=680',
  );
  if (!popup) {
    throw new Error('Izinkan jendela masuk Google di browser, lalu coba lagi.');
  }
  popup.opener = null;
  return {
    async open(url: string) {
      popup.location.replace(url);
    },
    close: () => popup.close(),
  };
}
