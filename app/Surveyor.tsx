import { useCallback, useState } from 'react';
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Link2,
  RefreshCw,
  UserRound,
} from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';
import { api, errorMessage } from './api';
import type { Account, SurveyorApplication, SurveyorKind } from './domain';
import {
  Back,
  Button,
  Choice,
  Copy,
  dateLabel,
  Empty,
  ErrorBox,
  Field,
  Panel,
} from './ui';
import { useRemote } from './useRemote';

const kindLabel = { individual: 'Individu', company: 'Perusahaan' };
const statusLabel = {
  pending: 'Sedang ditinjau',
  approved: 'Disetujui',
  rejected: 'Ditolak',
};

function ApplicationForm({
  previous,
  account,
  token,
  onSaved,
}: {
  previous: SurveyorApplication | null;
  account: Account;
  token: string;
  onSaved: (application: SurveyorApplication) => void;
}) {
  const [kind, setKind] = useState<SurveyorKind>(
    previous?.kind ?? 'individual',
  );
  const [fullName, setFullName] = useState(previous?.fullName ?? account.name);
  const [company, setCompany] = useState(previous?.company ?? '');
  const [registrationNumber, setRegistrationNumber] = useState(
    previous?.registrationNumber ?? '',
  );
  const [referenceUrl, setReferenceUrl] = useState(
    previous?.referenceUrl ?? '',
  );
  const [purpose, setPurpose] = useState(previous?.purpose ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setSaving(true);
    setError('');
    try {
      onSaved(
        await api<SurveyorApplication>('/surveyor/application', {
          method: 'POST',
          token,
          body: {
            kind,
            fullName,
            company,
            registrationNumber,
            referenceUrl,
            purpose,
          },
        }),
      );
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Panel style={styles.form}>
      <View accessibilityRole="radiogroup" style={styles.options}>
        <Copy kind="label">Jenis pembuat survei</Copy>
        <Choice
          label="Individu"
          icon={UserRound}
          selected={kind === 'individual'}
          onPress={() => setKind('individual')}
        />
        <Choice
          label="Perusahaan"
          icon={Building2}
          selected={kind === 'company'}
          onPress={() => setKind('company')}
        />
      </View>
      <Field
        label={
          kind === 'company'
            ? 'Nama penanggung jawab'
            : 'Nama sesuai profil profesional'
        }
        value={fullName}
        onChangeText={setFullName}
        maxLength={100}
        placeholder="Nama lengkap"
        autoComplete="name"
      />
      {kind === 'company' && (
        <>
          <Field
            label="Nama resmi perusahaan"
            value={company}
            onChangeText={setCompany}
            maxLength={120}
            placeholder="Nama badan usaha"
          />
          <Field
            label="Nomor registrasi usaha"
            value={registrationNumber}
            onChangeText={setRegistrationNumber}
            maxLength={64}
            placeholder="NIB atau nomor registrasi yang berlaku"
          />
        </>
      )}
      <Field
        label={
          kind === 'company'
            ? 'Situs resmi perusahaan'
            : 'Tautan profil profesional'
        }
        value={referenceUrl}
        onChangeText={setReferenceUrl}
        maxLength={300}
        placeholder="https://contoh.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <Field
        label="Tujuan pembuatan survei"
        value={purpose}
        onChangeText={setPurpose}
        maxLength={600}
        multiline
        placeholder="Jelaskan siapa yang ingin Anda survei dan alasan Anda"
      />
      <ErrorBox message={error} />
      <Button
        label="Kirim pengajuan"
        trailing={ArrowRight}
        onPress={submit}
        busy={saving}
      />
    </Panel>
  );
}

export function Surveyor({
  account,
  token,
  onBack,
  onStudio,
}: {
  account: Account;
  token: string;
  onBack: () => void;
  onStudio: () => Promise<void>;
}) {
  const load = useCallback(
    () =>
      api<{ application: SurveyorApplication | null }>(
        '/surveyor/application',
        { token },
      ),
    [token],
  );
  const remote = useRemote(load);
  const application = remote.data?.application;
  const approved =
    account.role !== 'respondent' || application?.status === 'approved';
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);

  async function openStudio() {
    setOpening(true);
    setError('');
    try {
      await onStudio();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setOpening(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <Back onPress={onBack} />
      <Copy kind="title" accessibilityRole="header">
        Akses pembuat survei
      </Copy>
      <ErrorBox message={remote.error || error} />
      {remote.error ? (
        <Button
          label="Coba lagi"
          tone="secondary"
          onPress={remote.reload}
          style={styles.start}
        />
      ) : null}
      {remote.loading && !remote.data && <Copy>Memuat status pengajuan…</Copy>}
      {approved ? (
        <Empty
          icon={ClipboardCheck}
          title="Akses sudah disetujui"
          detail="Anda bisa membuat survei dan tetap berpartisipasi sebagai responden."
        >
          <Button
            label="Buka Studio Survei"
            trailing={ArrowRight}
            busy={opening}
            onPress={openStudio}
          />
        </Empty>
      ) : application?.status === 'pending' ? (
        <Empty
          icon={ClipboardCheck}
          title="Pengajuan sedang ditinjau"
          detail={`Jenis akun ${kindLabel[
            application.kind
          ].toLowerCase()} diajukan pada ${dateLabel(
            application.submittedAt,
          )}.`}
        >
          <Button
            label="Periksa status"
            icon={RefreshCw}
            tone="secondary"
            busy={remote.loading}
            onPress={remote.reload}
          />
        </Empty>
      ) : remote.data ? (
        <>
          <Copy>
            Isi data verifikasi untuk mengajukan akses sebagai individu atau
            perusahaan. Peninjau akan memeriksa pengajuan sebelum Studio Survei
            dapat digunakan.
          </Copy>
          {application?.status === 'rejected' && (
            <Panel style={styles.form}>
              <Copy kind="heading">Pengajuan ditolak</Copy>
              <Copy>{application.reviewNote}</Copy>
              <Copy kind="small">
                Perbarui informasi di bawah ini untuk mengajukan kembali.
              </Copy>
            </Panel>
          )}
          <ApplicationForm
            previous={application ?? null}
            account={account}
            token={token}
            onSaved={next => remote.setData({ application: next })}
          />
        </>
      ) : null}
    </View>
  );
}

function ReviewCard({
  item,
  token,
  ownId,
  onDecision,
}: {
  item: SurveyorApplication;
  token: string;
  ownId: string;
  onDecision: (result: SurveyorApplication) => void;
}) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'approved' | 'rejected'>();

  async function review(status: 'approved' | 'rejected') {
    if (status === 'rejected' && !note.trim()) {
      setError('Masukkan alasan penolakan.');
      return;
    }
    setBusy(status);
    setError('');
    try {
      onDecision(
        await api<SurveyorApplication>(`/review/applications/${item.userId}`, {
          method: 'PATCH',
          token,
          body: { status, note },
        }),
      );
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <Panel style={styles.form}>
      <View style={styles.actions}>
        <Copy kind="heading">{item.fullName}</Copy>
        <Copy kind="small">
          {statusLabel[item.status]} · {dateLabel(item.submittedAt)}
        </Copy>
      </View>
      <Copy>
        {kindLabel[item.kind]} · {item.email}
      </Copy>
      {item.company ? (
        <Copy>
          {item.company} · {item.registrationNumber}
        </Copy>
      ) : null}
      <Copy>{item.purpose}</Copy>
      <Copy kind="small">{item.referenceUrl}</Copy>
      <Button
        label="Buka tautan verifikasi"
        icon={Link2}
        tone="plain"
        style={styles.start}
        onPress={() => {
          Linking.openURL(item.referenceUrl).catch(failure =>
            setError(errorMessage(failure)),
          );
        }}
      />
      {item.status === 'pending' && item.userId !== ownId && (
        <>
          <Field
            label="Catatan peninjauan"
            placeholder="Wajib diisi jika pengajuan ditolak"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={400}
          />
          <View style={styles.actions}>
            <Button
              label="Setujui"
              onPress={() => review('approved')}
              busy={busy === 'approved'}
              disabled={busy === 'rejected'}
            />
            <Button
              label="Tolak"
              tone="secondary"
              onPress={() => review('rejected')}
              busy={busy === 'rejected'}
              disabled={busy === 'approved'}
            />
          </View>
        </>
      )}
      {item.reviewNote ? <Copy kind="small">{item.reviewNote}</Copy> : null}
      <ErrorBox message={error} />
    </Panel>
  );
}

export function ReviewApplications({
  token,
  account,
  onBack,
}: {
  token: string;
  account: Account;
  onBack: () => void;
}) {
  const load = useCallback(
    () => api<SurveyorApplication[]>('/review/applications', { token }),
    [token],
  );
  const remote = useRemote(load);
  return (
    <View style={styles.wrap}>
      <Back onPress={onBack} />
      <Copy kind="title" accessibilityRole="header">
        Peninjauan pengajuan
      </Copy>
      <Button
        label="Perbarui daftar"
        icon={RefreshCw}
        tone="secondary"
        onPress={remote.reload}
        busy={remote.loading}
        style={styles.start}
      />
      <ErrorBox message={remote.error} />
      {remote.data?.length === 0 && (
        <Empty
          icon={ClipboardCheck}
          title="Belum ada pengajuan"
          detail="Pengajuan baru akan muncul di halaman ini."
        />
      )}
      {remote.data?.map(item => (
        <ReviewCard
          key={item.userId}
          item={item}
          token={token}
          ownId={account.id}
          onDecision={result =>
            remote.setData(current =>
              current?.map(entry =>
                entry.userId === result.userId ? result : entry,
              ),
            )
          }
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 700, alignSelf: 'center', gap: 14 },
  form: { padding: 18, gap: 13 },
  options: { gap: 7 },
  start: { alignSelf: 'flex-start' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
});
