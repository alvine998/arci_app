import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Gift,
  LogOut,
  UserRound,
  WalletCards,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { api, errorMessage } from './api';
import { roles } from './Auth';
import type { Account, Activity } from './domain';
import {
  Button,
  colors,
  Copy,
  dateLabel,
  Empty,
  ErrorBox,
  Field,
  Panel,
  Reward,
  Tile,
} from './ui';

export function ActivityPage({
  rewards,
  signedIn,
  entries,
  error,
  loading,
  onExplore,
  onSignIn,
  onRetry,
}: {
  rewards: boolean;
  signedIn: boolean;
  entries: Activity;
  error: string;
  loading: boolean;
  onExplore: () => void;
  onSignIn: () => void;
  onRetry: () => void;
}) {
  const points = entries.reduce((sum, item) => sum + item.points, 0);
  return (
    <View style={styles.wrap}>
      <View style={styles.gapSmall}>
        <Copy kind="title" accessibilityRole="header">
          {rewards ? 'Hadiah' : 'Aktivitas saya'}
        </Copy>
        <Copy>
          {rewards
            ? 'Dapatkan poin setiap kali Anda menyelesaikan survei atau jajak pendapat.'
            : 'Lihat survei dan jajak pendapat yang telah Anda selesaikan.'}
        </Copy>
      </View>
      {!signedIn ? (
        <Empty
          icon={rewards ? Gift : ClipboardList}
          title={rewards ? 'Mulai kumpulkan poin' : 'Lihat riwayat jawaban'}
          detail="Masuk atau buat akun responden untuk membuka halaman ini."
        >
          <Button label="Masuk" trailing={ArrowRight} onPress={onSignIn} />
        </Empty>
      ) : (
        <>
          {rewards && (
            <Panel style={styles.balance}>
              <Tile icon={WalletCards} />
              <Copy kind="small">Saldo poin Anda</Copy>
              <Copy kind="title" style={{ color: colors.brandDark }}>
                {error || loading ? '—' : points.toLocaleString('id-ID')} poin
              </Copy>
            </Panel>
          )}
          <Copy kind="section">
            {rewards ? 'Riwayat poin' : 'Survei yang selesai'}
          </Copy>
          <ErrorBox message={error} />
          {Boolean(error) && (
            <Button
              label="Coba lagi"
              tone="secondary"
              style={styles.start}
              onPress={onRetry}
            />
          )}
          {loading && !entries.length && <Copy>Memuat aktivitas…</Copy>}
          {!loading && !error && !entries.length && (
            <Empty
              icon={rewards ? Gift : ClipboardList}
              title={
                rewards ? 'Belum ada poin' : 'Belum ada survei yang selesai'
              }
              detail="Jelajahi survei terbaru untuk memulai."
            >
              <Button
                label="Jelajahi survei"
                trailing={ArrowRight}
                onPress={onExplore}
              />
            </Empty>
          )}
          {entries.length > 0 && (
            <Panel style={styles.items}>
              {entries.map((entry, index) => (
                <View
                  style={[styles.row, index > 0 && styles.rowBorder]}
                  key={entry.id}
                >
                  <Tile icon={rewards ? Gift : ClipboardList} />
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
  );
}

export function Profile({
  account,
  token,
  onUpdate,
  onSurveyor,
  onGuide,
  onReview,
  onLogout,
}: {
  account: Account;
  token: string;
  onUpdate: (account: Account) => void;
  onSurveyor: () => void;
  onGuide: () => void;
  onReview: () => void;
  onLogout: () => Promise<void>;
}) {
  const [name, setName] = useState(account.name);
  const [city, setCity] = useState(account.city);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState<'save' | 'logout'>();
  const role = roles.find(item => item.value === account.role);
  async function save() {
    if (!name.trim()) {
      setError('Masukkan nama Anda.');
      return;
    }
    setBusy('save');
    setError('');
    try {
      const update = await api<Account>('/account', {
        method: 'PATCH',
        token,
        body: { name, city },
      });
      onUpdate(update);
      setName(update.name);
      setCity(update.city);
      setSaved(true);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(undefined);
    }
  }
  async function logout() {
    setBusy('logout');
    setError('');
    try {
      await onLogout();
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(undefined);
    }
  }
  return (
    <View style={styles.wrap}>
      <View style={styles.gapSmall}>
        <Copy kind="title" accessibilityRole="header">
          Profil
        </Copy>
        <Copy>Kelola akun Arci Anda.</Copy>
      </View>
      <Panel style={styles.form}>
        <View style={styles.profileTitle}>
          <Tile icon={role?.icon ?? UserRound} />
          <View style={styles.flex}>
            <Copy kind="heading">
              {account.role === 'respondent'
                ? 'Responden'
                : `Responden dan ${role?.label.toLowerCase()}`}
            </Copy>
            <Copy kind="small">
              {account.email}
              {account.company ? ` · ${account.company}` : ''}
            </Copy>
          </View>
        </View>
        <Field
          label="Nama lengkap"
          value={name}
          onChangeText={value => {
            setName(value);
            setSaved(false);
          }}
          maxLength={80}
          autoComplete="name"
        />
        <Field
          label="Kota (opsional)"
          value={city}
          onChangeText={value => {
            setCity(value);
            setSaved(false);
          }}
          maxLength={100}
        />
        <Copy kind="small">
          Data profil hanya dibagikan kepada pembuat survei jika Anda memilihnya
          sebelum mengirim jawaban.
        </Copy>
        <ErrorBox message={error} />
        {saved && (
          <Copy
            accessibilityLiveRegion="polite"
            kind="small"
            style={{ color: colors.green }}
          >
            Perubahan disimpan.
          </Copy>
        )}
        <Button
          label="Simpan perubahan"
          onPress={save}
          busy={busy === 'save'}
          disabled={busy === 'logout'}
          style={styles.start}
        />
      </Panel>
      <Button
        label={
          account.role === 'respondent'
            ? 'Ajukan akses pembuat survei'
            : 'Buka Studio Survei'
        }
        icon={ClipboardList}
        tone="soft"
        onPress={onSurveyor}
        style={styles.start}
      />
      <Button
        label="Panduan pengguna"
        icon={BookOpen}
        tone="secondary"
        onPress={onGuide}
        style={styles.start}
      />
      {account.canReview && (
        <Button
          label="Tinjau pengajuan pembuat survei"
          icon={ClipboardCheck}
          tone="secondary"
          onPress={onReview}
          style={styles.start}
        />
      )}
      <Button
        label="Keluar"
        icon={LogOut}
        tone="secondary"
        style={styles.start}
        onPress={logout}
        busy={busy === 'logout'}
        disabled={busy === 'save'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { width: '100%', maxWidth: 710, alignSelf: 'center', gap: 16 },
  gapSmall: { gap: 5 },
  balance: { backgroundColor: colors.soft, padding: 19, gap: 5 },
  items: { paddingHorizontal: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
  },
  rowBorder: { borderTopWidth: 1, borderColor: colors.line },
  form: { padding: 18, gap: 12 },
  profileTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  start: { alignSelf: 'flex-start' },
});
