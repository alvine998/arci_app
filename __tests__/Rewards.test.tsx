import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import {
  calculateBalance,
  type Activity,
  type RewardItem,
  type RewardRedemption,
  type RewardRule,
} from '../app/domain';
import { RewardsPage } from '../app/Rewards';

const mockApi = jest.fn();
jest.mock('../app/api', () => ({
  api: (...args: unknown[]) => mockApi(...args),
  errorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Terjadi kesalahan.',
}));

const sampleRewards: RewardItem[] = [
  {
    id: 'r1',
    title: 'Voucher Kopi Rp25.000',
    description: 'Berlaku di kedai mitra.',
    category: 'Voucher',
    pointsCost: 100,
    stock: 2,
    imageUrl: '',
    active: true,
    createdAt: '2026-01-05T08:00:00.000Z',
    updatedAt: '2026-01-05T08:00:00.000Z',
  },
];

const sampleRules: RewardRule[] = [
  {
    id: 'rule1',
    title: 'Minimal 1 survei selesai',
    description: 'Selesaikan minimal 1 survei.',
    ruleType: 'min_surveys',
    threshold: 1,
    active: true,
    sortOrder: 1,
    createdAt: '2026-01-05T08:00:00.000Z',
    updatedAt: '2026-01-05T08:00:00.000Z',
  },
];

const sampleEntries: Activity = [
  {
    id: 'a1',
    surveyId: 's1',
    title: 'Survei Transportasi',
    points: 150,
    createdAt: '2026-01-05T08:00:00.000Z',
  },
];

const rejectedRedemption: RewardRedemption = {
  id: 'red-rej',
  userId: 'u1',
  rewardId: 'r1',
  rewardTitle: 'Voucher Kopi Rp25.000',
  rewardCategory: 'Voucher',
  pointsSpent: 100,
  note: '',
  status: 'rejected',
  adminNote: 'Dibatalkan',
  createdAt: '2026-01-06T08:00:00.000Z',
  updatedAt: '2026-01-06T09:00:00.000Z',
};

const pendingRedemption: RewardRedemption = {
  ...rejectedRedemption,
  id: 'red-pen',
  pointsSpent: 50,
  status: 'pending',
  adminNote: '',
};

test('calculateBalance deducts non-rejected redemptions and ignores rejected ones', () => {
  expect(
    calculateBalance(sampleEntries, [rejectedRedemption, pendingRedemption]),
  ).toEqual({
    earned: 150,
    spent: 50,
    available: 100,
  });
});

test('RewardsPage renders catalog, rules, and allows confirming a redemption', async () => {
  const redeemedResponse = {
    redemption: {
      ...pendingRedemption,
      id: 'red-new',
      pointsSpent: 100,
      note: '081234567890',
    },
    balance: 50,
    reward: { ...sampleRewards[0], stock: 1 },
  };
  mockApi.mockResolvedValueOnce(redeemedResponse);
  const onRedeemed = jest.fn();

  let screen!: ReactTestRenderer;
  try {
    await act(() => {
      screen = create(
        <RewardsPage
          signedIn
          token="test-token"
          rewards={sampleRewards}
          rules={sampleRules}
          entries={sampleEntries}
          redemptions={[]}
          loading={false}
          error=""
          onRetry={() => {}}
          onExplore={() => {}}
          onSignIn={() => {}}
          onRedeemed={onRedeemed}
        />,
      );
    });

    const texts = () =>
      screen.root
        .findAllByType(Text)
        .map(node => node.props.children)
        .flat()
        .join(' ');
    expect(texts()).toContain('Voucher Kopi Rp25.000');

    // Open redeem confirmation modal
    const openBtn = screen.root
      .findAllByProps({ accessibilityRole: 'button' })
      .find(node =>
        node
          .findAllByType(Text)
          .some(t => t.props.children === 'Tukar hadiah'),
      );
    expect(openBtn).toBeDefined();

    await act(() => {
      openBtn!.props.onPress();
    });

    const confirmBtn = screen.root
      .findAllByProps({ accessibilityRole: 'button' })
      .find(node =>
        node
          .findAllByType(Text)
          .some(t => t.props.children === 'Konfirmasi tukar'),
      );
    expect(confirmBtn).toBeDefined();

    await act(async () => {
      await confirmBtn!.props.onPress();
    });

    expect(mockApi).toHaveBeenCalledWith('/rewards/r1/redeem', {
      method: 'POST',
      token: 'test-token',
      body: { note: '' },
    });
    expect(onRedeemed).toHaveBeenCalledWith(redeemedResponse);
    expect(texts()).toContain('Berhasil menukar');

    // Switch to rules tab
    const rulesTab = screen.root
      .findAllByProps({ accessibilityRole: 'tab' })
      .find(node =>
        node.findAllByType(Text).some(t => t.props.children === 'Aturan'),
      );
    expect(rulesTab).toBeDefined();
    await act(() => {
      rulesTab!.props.onPress();
    });
    expect(texts()).toContain('Minimal 1 survei selesai');
    expect(texts()).toContain('Terpenuhi');
  } finally {
    await act(() => screen?.unmount());
    mockApi.mockReset();
  }
});
