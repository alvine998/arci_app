import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { UserGuide } from '../app/UserGuide';
import { Button } from '../app/ui';

test('opens and closes guide topics and returns to the previous screen', async () => {
  const onBack = jest.fn();
  let screen!: ReactTestRenderer;
  await act(() => {
    screen = create(<UserGuide onBack={onBack} />);
  });
  const topic = screen.root.findByProps({
    accessibilityLabel: 'Melihat riwayat dan poin',
  });
  expect(topic.props.accessibilityState.expanded).toBe(false);
  for (const expanded of [true, false]) {
    await act(() => {
      topic.props.onPress();
    });
    expect(topic.props.accessibilityState.expanded).toBe(expanded);
  }
  screen.root.findByType(Button).props.onPress();
  expect(onBack).toHaveBeenCalledTimes(1);
  await act(() => screen.unmount());
});
