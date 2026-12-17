/* eslint-env jest */
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('./app/platform', () => ({
  apiOrigin: '',
  canConfigureServer: false,
  heroArt: 1,
  tokenStorage: {
    getItem: async () => null,
    setItem: async () => {},
    removeItem: async () => {},
  },
}));
