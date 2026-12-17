/* eslint-env jest */
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('./app/platform', () => ({
  apiOrigin: '',
  canConfigureServer: false,
  heroArt: 1,
  mainLogo: 2,
  secondaryLogo: 3,
  tokenStorage: {
    getItem: async () => null,
    setItem: async () => {},
    removeItem: async () => {},
  },
}));
