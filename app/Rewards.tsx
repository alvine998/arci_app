import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Gift,
  HeartHandshake,
  Info,
  Package,
  ScrollText,
  Smartphone,
  Ticket,
  Wallet,
  WalletCards,
  XCircle,
} from 'lucide-react-native';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { api, errorMessage } from './api';
import {
  calculateBalance,
  rewardCategories,
  rewardCategoryLabels,
  type Activity,
  type RedeemResponse,
  type RedemptionStatus,
  type RewardCategory,
  type RewardItem,
  type RewardRedemption,
  type RewardRule,
} from './domain';
import {
  Button,
  colors,
  Copy,
  dateLabel,
  Empty,
  ErrorBox,
  Field,
  Modal,
  Panel,
  Reward,
  Tile,
} from './ui';

type SubTab = 'catalog' | 'rules' | 'history';

const categoryIcons: Record<RewardCategory, typeof Gift> = {
  Voucher: Ticket,
  'E-Wallet': Wallet,
  Pulsa: Smartphone,
  Merchandise: Package,
  Donation: HeartHandshake,
};

const statusLabels: Record<RedemptionStatus, string> = {
  pending: 'Diproses',
  fulfilled: 'Selesai',
  rejected: 'Ditolak',
};

const statusColors: Record<RedemptionStatus, string> = {
  pending: '#9a5b13',
  fulfilled: colors.green,
  rejected: colors.danger,
};

const HOUR_MS = 3600_000;
const DAY_MS = 24 * HOUR_MS;

function ruleBadgeLabel(rule: RewardRule) {
  if (rule.ruleType === 'general' || rule.threshold === null) {
    return 'Informasi';
  }
  switch (rule.ruleType) {
    case 'min_points':
      return `Min. ${rule.threshold.toLocaleString('id-ID')} poin`;
    case 'min_surveys':
      return `Min. ${rule.threshold} survei`;
    case 'max_redemptions_per_day':
      return `Maks. ${rule.threshold} kali / 24 jam`;
    case 'max_redemptions_per_reward':
      return `Maks. ${rule.threshold} kali / hadiah`;
    case 'cooldown_hours':
      return `Jeda ${rule.threshold} jam`;
  }
}

function evaluateRule(
  rule: RewardRule,
  {
    available,
    surveyCount,
    redemptions,
    rewardId,
  }: {
    available: number;
    surveyCount: number;
    redemptions: RewardRedemption[];
    rewardId?: string;
  },
): { met: boolean; reason?: string } {
  if (rule.ruleType === 'general' || rule.threshold === null) {
    return { met: true };
  }
  const active = redemptions.filter(item => item.status !== 'rejected');
  const now = Date.now();
  switch (rule.ruleType) {
    case 'min_points':
      return available >= rule.threshold
        ? { met: true }
        : {
            met: false,
            reason: `Min. ${rule.threshold.toLocaleString('id-ID')} poin`,
          };
    case 'min_surveys':
      return surveyCount >= rule.threshold
        ? { met: true }
        : { met: false, reason: `Min. ${rule.threshold} survei` };
    case 'max_redemptions_per_day': {
      const todayCount = active.filter(
        item => now - Date.parse(item.createdAt) < DAY_MS,
      ).length;
      return todayCount < rule.threshold
        ? { met: true }
        : { met: false, reason: 'Batas harian tercapai' };
    }
    case 'max_redemptions_per_reward': {
      if (!rewardId) return { met: true };
      const count = active.filter(item => item.rewardId === rewardId).length;
      return count < rule.threshold
        ? { met: true }
        : { met: false, reason: 'Batas hadiah tercapai' };
    }
    case 'cooldown_hours': {
      const latestMs = active.reduce(
        (max, item) => Math.max(max, Date.parse(item.createdAt) || 0),
        0,
      );
      if (latestMs > 0 && now - latestMs < rule.threshold * HOUR_MS) {
        return { met: false, reason: `Jeda ${rule.threshold} jam` };
      }
      return { met: true };
    }
  }
}

export function RewardsPage({
  signedIn,
  token,
  rewards,
  rules,
  entries,
  redemptions,
  loading,
  error,
  onRetry,
  onExplore,
  onSignIn,
  onRedeemed,
}: {
  signedIn: boolean;
  token?: string;
  rewards: RewardItem[];
  rules: RewardRule[];
  entries: Activity;
  redemptions: RewardRedemption[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onExplore: () => void;
  onSignIn: () => void;
  onRedeemed: (result: RedeemResponse) => void;
}) {
  const [tab, setTab] = useState<SubTab>('catalog');
  const [category, setCategory] = useState<'all' | RewardCategory>('all');
  const [selected, setSelected] = useState<RewardItem | null>(null);
  const [note, setNote] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState('');
  const [notice, setNotice] = useState('');

  const { earned, spent, available } = calculateBalance(entries, redemptions);
  const surveyCount = entries.length;

  const categories = [
    'all' as const,
    ...rewardCategories.filter(
      item =>
        rewards.some(reward => reward.category === item) || category === item,
    ),
  ];

  const visibleRewards = rewards.filter(
    item => category === 'all' || item.category === category,
  );

  function blockReason(reward: RewardItem): string | null {
    if (reward.stock !== null && reward.stock <= 0) {
      return 'Stok habis';
    }
    if (available < reward.pointsCost) {
      return 'Poin belum cukup';
    }
    for (const rule of rules) {
      const check = evaluateRule(rule, {
        available,
        surveyCount,
        redemptions,
        rewardId: reward.id,
      });
      if (!check.met) {
        return check.reason ?? 'Syarat belum terpenuhi';
      }
    }
    return null;
  }

  async function confirmRedeem() {
    if (!selected || !token) return;
    setRedeeming(true);
    setRedeemError('');
    try {
      const result = await api<RedeemResponse>(
        `/rewards/${encodeURIComponent(selected.id)}/redeem`,
        {
          method: 'POST',
          token,
          body: { note: note.trim() },
        },
      );
      setNotice(
        `Berhasil menukar "${result.reward.title}". Saldo tersisa ${result.balance.toLocaleString('id-ID')} poin.`,
      );
      setSelected(null);
      setNote('');
      onRedeemed(result);
    } catch (failure) {
      setRedeemError(errorMessage(failure));
    } finally {
      setRedeeming(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.gapSmall}>
        <Copy kind="title" accessibilityRole="header">
          Hadiah
        </Copy>
        <Copy>
          Tukarkan poin survei Anda dengan berbagai hadiah dan pelajari aturan
          penukarannya.
        </Copy>
      </View>

      {signedIn && (
        <Panel style={styles.balance}>
          <View style={styles.balanceHeader}>
            <Tile icon={WalletCards} background={colors.white} />
            <View style={styles.flex}>
              <Copy kind="small">Saldo poin tersedia</Copy>
              <Copy kind="title" style={{ color: colors.brandDark }}>
                {loading && !entries.length && !redemptions.length
                  ? '—'
                  : `${available.toLocaleString('id-ID')} poin`}
              </Copy>
            </View>
          </View>
          <View style={styles.balanceMeta}>
            <View style={styles.metaItem}>
              <Copy kind="small">Total diperoleh</Copy>
              <Copy kind="label">{earned.toLocaleString('id-ID')} poin</Copy>
            </View>
            <View style={styles.metaItem}>
              <Copy kind="small">Total ditukar</Copy>
              <Copy kind="label">{spent.toLocaleString('id-ID')} poin</Copy>
            </View>
          </View>
        </Panel>
      )}

      {Boolean(notice) && (
        <Panel style={styles.notice}>
          <CheckCircle2 size={18} color={colors.green} />
          <Copy kind="small" style={styles.noticeText}>
            {notice}
          </Copy>
        </Panel>
      )}

      <View accessibilityRole="tablist" style={styles.tabs}>
        {(
          [
            { id: 'catalog', label: 'Katalog' },
            { id: 'rules', label: 'Aturan' },
            { id: 'history', label: 'Riwayat' },
          ] as const
        ).map(item => (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === item.id }}
            onPress={() => setTab(item.id)}
            style={[styles.tab, tab === item.id && styles.tabActive]}
          >
            <Copy
              kind="label"
              style={tab === item.id ? styles.tabActiveText : styles.tabText}
            >
              {item.label}
            </Copy>
          </Pressable>
        ))}
      </View>

      <ErrorBox message={error} />
      {Boolean(error) && (
        <Button
          label="Coba lagi"
          tone="secondary"
          style={styles.start}
          onPress={onRetry}
        />
      )}

      {tab === 'catalog' && (
        <View style={styles.gap}>
          {categories.length > 1 && (
            <View style={styles.filters}>
              {categories.map(item => (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected: category === item }}
                  onPress={() => setCategory(item)}
                  style={[styles.chip, category === item && styles.chipActive]}
                >
                  <Copy
                    kind="label"
                    style={
                      category === item ? styles.chipActiveText : styles.chipText
                    }
                  >
                    {item === 'all' ? 'Semua' : rewardCategoryLabels[item]}
                  </Copy>
                </Pressable>
              ))}
            </View>
          )}

          {loading && !rewards.length ? (
            <Copy>Memuat katalog hadiah…</Copy>
          ) : !visibleRewards.length ? (
            <Empty
              icon={Gift}
              title="Belum ada hadiah tersedia"
              detail="Periksa kembali nanti untuk penawaran hadiah terbaru."
            />
          ) : (
            <View style={styles.gap}>
              {visibleRewards.map(reward => {
                const Icon = categoryIcons[reward.category] ?? Gift;
                const reason = signedIn ? blockReason(reward) : null;
                const hasImage =
                  reward.imageUrl && reward.imageUrl.startsWith('https://');
                return (
                  <Panel key={reward.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      {hasImage ? (
                        <Image
                          source={{ uri: reward.imageUrl }}
                          accessibilityLabel={reward.title}
                          resizeMode="cover"
                          style={styles.thumb}
                        />
                      ) : (
                        <Tile icon={Icon} />
                      )}
                      <View style={styles.flex}>
                        <Copy kind="label" style={styles.categoryLabel}>
                          {rewardCategoryLabels[reward.category]}
                        </Copy>
                        <Copy kind="heading">{reward.title}</Copy>
                      </View>
                      <Reward points={reward.pointsCost} />
                    </View>
                    <Copy kind="small">{reward.description}</Copy>
                    <View style={styles.cardFooter}>
                      <Copy
                        kind="small"
                        style={
                          reward.stock === 0 ? { color: colors.danger } : undefined
                        }
                      >
                        {reward.stock === null
                          ? 'Stok tersedia'
                          : reward.stock === 0
                          ? 'Stok habis'
                          : `Sisa ${reward.stock.toLocaleString('id-ID')}`}
                      </Copy>
                      {signedIn ? (
                        <Button
                          label={reason ?? 'Tukar hadiah'}
                          disabled={Boolean(reason)}
                          tone={reason ? 'soft' : 'primary'}
                          onPress={() => {
                            setNotice('');
                            setRedeemError('');
                            setNote('');
                            setSelected(reward);
                          }}
                          style={styles.actionButton}
                        />
                      ) : (
                        <Button
                          label="Masuk untuk tukar"
                          trailing={ArrowRight}
                          tone="secondary"
                          onPress={onSignIn}
                          style={styles.actionButton}
                        />
                      )}
                    </View>
                  </Panel>
                );
              })}
            </View>
          )}
        </View>
      )}

      {tab === 'rules' && (
        <View style={styles.gap}>
          {loading && !rules.length ? (
            <Copy>Memuat aturan penukaran…</Copy>
          ) : !rules.length ? (
            <Empty
              icon={ScrollText}
              title="Belum ada aturan khusus"
              detail="Anda dapat menukar hadiah selama saldo poin dan stok mencukupi."
            />
          ) : (
            rules.map(rule => {
              const check = signedIn
                ? evaluateRule(rule, { available, surveyCount, redemptions })
                : null;
              const isGeneral = rule.ruleType === 'general';
              return (
                <Panel key={rule.id} style={styles.ruleCard}>
                  <Tile icon={isGeneral ? Info : ScrollText} />
                  <View style={styles.flex}>
                    <Copy kind="heading">{rule.title}</Copy>
                    <Copy kind="small" style={styles.ruleDesc}>
                      {rule.description}
                    </Copy>
                    <View style={styles.ruleMeta}>
                      <View style={styles.ruleBadge}>
                        <Copy kind="label" style={styles.ruleBadgeText}>
                          {ruleBadgeLabel(rule)}
                        </Copy>
                      </View>
                      {signedIn && !isGeneral && check && (
                        <View style={styles.statusRow}>
                          {check.met ? (
                            <CheckCircle2 size={14} color={colors.green} />
                          ) : (
                            <XCircle size={14} color={colors.danger} />
                          )}
                          <Copy
                            kind="small"
                            style={{
                              color: check.met ? colors.green : colors.danger,
                              fontWeight: '700',
                            }}
                          >
                            {check.met ? 'Terpenuhi' : 'Belum terpenuhi'}
                          </Copy>
                        </View>
                      )}
                    </View>
                  </View>
                </Panel>
              );
            })
          )}
        </View>
      )}

      {tab === 'history' && (
        <View style={styles.gap}>
          {!signedIn ? (
            <Empty
              icon={Gift}
              title="Lihat riwayat poin dan penukaran"
              detail="Masuk atau buat akun responden untuk membuka riwayat Anda."
            >
              <Button label="Masuk" trailing={ArrowRight} onPress={onSignIn} />
            </Empty>
          ) : (
            <>
              <Copy kind="section">Riwayat penukaran</Copy>
              {!redemptions.length ? (
                <Empty
                  icon={Gift}
                  title="Belum ada penukaran"
                  detail="Pilih hadiah di tab Katalog untuk mulai menukarkan poin Anda."
                />
              ) : (
                <Panel style={styles.items}>
                  {redemptions.map((item, index) => (
                    <View
                      key={item.id}
                      style={[styles.row, index > 0 && styles.rowBorder]}
                    >
                      <Tile
                        icon={
                          item.status === 'fulfilled'
                            ? CheckCircle2
                            : item.status === 'rejected'
                            ? XCircle
                            : Clock3
                        }
                        color={statusColors[item.status]}
                      />
                      <View style={styles.flex}>
                        <Copy kind="heading">{item.rewardTitle}</Copy>
                        <Copy kind="small">
                          {dateLabel(item.createdAt)} ·{' '}
                          <Copy
                            kind="small"
                            style={{
                              color: statusColors[item.status],
                              fontWeight: '700',
                            }}
                          >
                            {statusLabels[item.status]}
                          </Copy>
                        </Copy>
                        {Boolean(item.note) && (
                          <Copy kind="small">Catatan: {item.note}</Copy>
                        )}
                        {Boolean(item.adminNote) && (
                          <Copy kind="small" style={styles.adminNote}>
                            Admin: {item.adminNote}
                          </Copy>
                        )}
                      </View>
                      <Copy
                        kind="label"
                        style={{
                          color:
                            item.status === 'rejected'
                              ? colors.green
                              : colors.ink,
                        }}
                      >
                        {item.status === 'rejected' ? '+' : '-'}
                        {item.pointsSpent.toLocaleString('id-ID')} poin
                      </Copy>
                    </View>
                  ))}
                </Panel>
              )}

              <Copy kind="section">Riwayat poin masuk</Copy>
              {!entries.length ? (
                <Empty
                  icon={ClipboardList}
                  title="Belum ada poin masuk"
                  detail="Jelajahi survei terbaru untuk mengumpulkan poin."
                >
                  <Button
                    label="Jelajahi survei"
                    trailing={ArrowRight}
                    onPress={onExplore}
                  />
                </Empty>
              ) : (
                <Panel style={styles.items}>
                  {entries.map((entry, index) => (
                    <View
                      style={[styles.row, index > 0 && styles.rowBorder]}
                      key={entry.id}
                    >
                      <Tile icon={ClipboardList} />
                      <View style={styles.flex}>
                        <Copy kind="heading">{entry.title}</Copy>
                        <Copy kind="small">{dateLabel(entry.createdAt)}</Copy>
                      </View>
                      <Reward points={entry.points} />
                    </View>
                  ))}
                </Panel>
              )}
            </>
          )}
        </View>
      )}

      <Modal
        visible={Boolean(selected)}
        title="Konfirmasi penukaran"
        onClose={() => {
          if (!redeeming) {
            setSelected(null);
            setRedeemError('');
          }
        }}
      >
        {selected && (
          <View style={styles.gap}>
            <View style={styles.modalSummary}>
              <Copy kind="heading">{selected.title}</Copy>
              <Copy kind="small">{selected.description}</Copy>
              <View style={styles.summaryRow}>
                <Copy kind="small">Biaya penukaran</Copy>
                <Copy kind="label">
                  {selected.pointsCost.toLocaleString('id-ID')} poin
                </Copy>
              </View>
              <View style={styles.summaryRow}>
                <Copy kind="small">Sisa saldo setelah tukar</Copy>
                <Copy kind="label">
                  {(available - selected.pointsCost).toLocaleString('id-ID')}{' '}
                  poin
                </Copy>
              </View>
            </View>
            <Field
              label="Catatan pengiriman (opsional)"
              placeholder="Contoh: nomor ponsel, akun e-wallet, atau email tujuan"
              value={note}
              onChangeText={setNote}
              maxLength={300}
              multiline
            />
            <ErrorBox message={redeemError} />
            <Button
              label="Konfirmasi tukar"
              onPress={confirmRedeem}
              busy={redeeming}
            />
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { width: '100%', maxWidth: 710, alignSelf: 'center', gap: 16 },
  gap: { gap: 12 },
  gapSmall: { gap: 5 },
  balance: { backgroundColor: colors.soft, padding: 19, gap: 14 },
  balanceHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  balanceMeta: {
    flexDirection: 'row',
    gap: 20,
    borderTopWidth: 1,
    borderColor: colors.line,
    paddingTop: 12,
  },
  metaItem: { gap: 2 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    backgroundColor: '#e4f6ec',
    borderColor: '#b9e6cc',
  },
  noticeText: { flex: 1, color: colors.green, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: {
    minHeight: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabText: { color: colors.muted },
  tabActiveText: { color: colors.white },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    minHeight: 32,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingHorizontal: 11,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.soft, borderColor: colors.ink },
  chipText: { color: colors.muted, fontSize: 12 },
  chipActiveText: { color: colors.ink, fontSize: 12, fontWeight: '800' },
  card: { padding: 15, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.soft },
  categoryLabel: {
    fontSize: 11,
    letterSpacing: 0.35,
    textTransform: 'uppercase',
    color: colors.faint,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderColor: colors.line,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  actionButton: { minHeight: 38, paddingHorizontal: 14 },
  ruleCard: { flexDirection: 'row', gap: 12, padding: 15, alignItems: 'flex-start' },
  ruleDesc: { marginTop: 3 },
  ruleMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  ruleBadge: {
    backgroundColor: colors.soft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  ruleBadgeText: { fontSize: 11 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  items: { paddingHorizontal: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
  },
  rowBorder: { borderTopWidth: 1, borderColor: colors.line },
  adminNote: { color: colors.ink, fontWeight: '600' },
  start: { alignSelf: 'flex-start' },
  modalSummary: {
    backgroundColor: colors.soft,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
});
