import React from 'react';
import { Image } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import App, { safeBack } from '../App';
import { mainLogo, secondaryLogo } from '../app/platform';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../app/api', () => ({
  api: async () => [],
  onSessionExpired: () => () => {},
}));

test('shows only the wordmark and progress bar on launch and keeps the main logo on the home button', async () => {
  jest.useFakeTimers();
  let screen!: ReactTestRenderer;
  try {
    await act(() => {
      screen = create(<App />);
    });
    const sources = () =>
      screen.root.findAllByType(Image).map(image => image.props.source);
    expect(sources()).toEqual([secondaryLogo]);
    expect(
      screen.root.findByProps({ accessibilityRole: 'progressbar' }),
    ).toBeDefined();
    await act(() => {
      jest.advanceTimersByTime(1200);
    });
    const home = screen.root.findByProps({
      accessibilityLabel: 'Beranda Arci',
    });
    expect(home.findByType(Image).props.source).toBe(mainLogo);
    expect(sources()).not.toContain(secondaryLogo);
  } finally {
    await act(() => screen?.unmount());
    jest.useRealTimers();
  }
});

describe('safeBack (Kembali from the login screen)', () => {
  test.each([
    { name: 'profile' },
    { name: 'apply' },
    { name: 'review' },
    { name: 'studio' },
    { name: 'create' },
    { name: 'results', id: 'abc' },
  ] as const)('signed out, back to %s falls back to explore', back => {
    expect(safeBack(back, false)).toEqual({ name: 'explore' });
  });

  test('keeps public routes when signed out', () => {
    const explore = { name: 'explore' } as const;
    const activity = { name: 'activity' } as const;
    const survey = { name: 'survey', survey: {} as never } as const;
    expect(safeBack(explore, false)).toBe(explore);
    expect(safeBack(activity, false)).toBe(activity);
    expect(safeBack(survey, false)).toBe(survey);
  });

  test('keeps session-only routes when signed in', () => {
    const profile = { name: 'profile' } as const;
    expect(safeBack(profile, true)).toBe(profile);
  });
});
