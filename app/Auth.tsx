import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  ClipboardPenLine,
  Globe,
  KeyRound,
  UserRound,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { api, errorMessage } from './api';
import type {
  Account,
  GoogleStart,
  GoogleStatus,
  OtpChallenge,
} from './domain';
import { prepareGoogleWindow } from './platform';
import { Back, Button, Copy, ErrorBox, Field, Panel, Tile } from './ui';
import { useRemote } from './useRemote';

export const roles = [
  { value: 'respondent', label: 'Responden', icon: UserRound },
  {
    value: 'individual',
    label: 'Pembuat survei individu',
    icon: ClipboardPenLine,
  },
  { value: 'company', label: 'Pembuat survei perusahaan', icon: Building2 },
] as const;

export type Session = { token: string; account: Account };
export type AuthMode = 'login' | 'register';

const options = () => api<{ google: boolean; demo: boolean }>('/auth/options');

export function Auth({
  initialMode,
  onBack,
  onSuccess,
}: {
  initialMode: AuthMode;
  onBack: () => void;
  onSuccess: (session: Session) => Promise<void>;
}) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState<OtpChallenge>();
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<
    'credentials' | 'otp' | 'resend' | 'google' | 'demo'
  >();
  const googleAbort = useRef<AbortController | undefined>(undefined);
  const externalWindow = useRef<
    ReturnType<typeof prepareGoogleWindow> | undefined
  >(undefined);
  const authOptions = useRemote(options);
  const signingUp = mode === 'register';
  const seconds = Math.max(0, Math.ceil((retryAt - now) / 1000));

  useEffect(
    () => () => {
      googleAbort.current?.abort();
      externalWindow.current?.close();
    },
    [],
  );

  useEffect(() => {
    if (!challenge) {
      return;
    }
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= retryAt) {
        clearInterval(timer);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [challenge, retryAt]);

  function receiveChallenge(next: OtpChallenge) {
    setChallenge(next);
    const current = Date.now();
    setNow(current);
    setRetryAt(current + next.resendAfter * 1000);
    setCode('');
    setPassword('');
  }

  async function submit() {
    if (!email.trim() || password.length < 8 || (signingUp && !name.trim())) {
      setError(
        'Lengkapi kolom wajib dan gunakan kata sandi minimal 8 karakter.',
      );
      return;
    }
    setBusy('credentials');
    setError('');
    try {
      receiveChallenge(
        await api<OtpChallenge>(`/${mode}`, {
          method: 'POST',
          body: {
            email: email.trim(),
            password,
            ...(signingUp ? { name } : {}),
          },
        }),
      );
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(undefined);
    }
  }

  async function verify() {
    if (!challenge || code.length !== 6) {
      setError('Masukkan 6 digit kode OTP.');
      return;
    }
    setBusy('otp');
    setError('');
    try {
      await onSuccess(
        await api<Session>('/auth/otp/verify', {
          method: 'POST',
          body: { challengeId: challenge.challengeId, code },
        }),
      );
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(undefined);
    }
  }

  async function resend() {
    if (!challenge || seconds) {
      return;
    }
    setBusy('resend');
    setError('');
    try {
      receiveChallenge(
        await api<OtpChallenge>('/auth/otp/resend', {
          method: 'POST',
          body: { challengeId: challenge.challengeId },
        }),
      );
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(undefined);
    }
  }

  async function google(demo: boolean) {
    setBusy(demo ? 'demo' : 'google');
    setError('');
    const controller = new AbortController();
    googleAbort.current = controller;
    try {
      if (demo) {
        receiveChallenge(
          await api<OtpChallenge>('/auth/google/demo', {
            method: 'POST',
            signal: controller.signal,
          }),
        );
        return;
      }
      const popup = prepareGoogleWindow();
      externalWindow.current = popup;
      const run = await api<GoogleStart>('/auth/google/start', {
        method: 'POST',
        signal: controller.signal,
      });
      await popup.open(run.url);
      const expires = Date.now() + 5 * 60_000;
      while (!controller.signal.aborted && Date.now() < expires) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (controller.signal.aborted) {
          return;
        }
        const result = await api<GoogleStatus>('/auth/google/status', {
          method: 'POST',
          body: { pollToken: run.pollToken },
          signal: controller.signal,
        });
        if (result.status === 'ready') {
          receiveChallenge(result.challenge);
          return;
        }
      }
      if (!controller.signal.aborted) {
        setError('Sesi Google sudah habis. Coba lagi.');
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(errorMessage(failure));
      }
    } finally {
      externalWindow.current?.close();
      externalWindow.current = undefined;
      setBusy(undefined);
    }
  }

  if (challenge) {
    return (
      <View style={styles.wrap}>
        <Back
          onPress={() => {
            if (!busy) {
              setChallenge(undefined);
              setError('');
            }
          }}
        />
        <View style={styles.heading}>
          <Tile icon={KeyRound} />
          <Copy kind="title" accessibilityRole="header">
            Verifikasi OTP
          </Copy>
          <Copy>
            {challenge.demoCode
              ? `Gunakan kode demo ${challenge.demoCode} untuk melanjutkan.`
              : `Masukkan 6 digit kode yang dikirim ke ${challenge.emailHint}.`}
          </Copy>
        </View>
        <Panel style={styles.form}>
          <Field
            label="Kode OTP"
            placeholder="••••••"
            value={code}
            onChangeText={value =>
              setCode(value.replace(/\D/g, '').slice(0, 6))
            }
            maxLength={6}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            onSubmitEditing={busy ? undefined : verify}
          />
          <ErrorBox message={error} />
          <Button
            label="Verifikasi kode"
            trailing={ArrowRight}
            onPress={verify}
            busy={busy === 'otp'}
            disabled={busy === 'resend'}
          />
          <Button
            label={
              seconds
                ? `Kirim ulang dalam ${seconds} detik`
                : 'Kirim ulang kode'
            }
            tone="plain"
            onPress={resend}
            busy={busy === 'resend'}
            disabled={Boolean(seconds) || busy === 'otp'}
          />
        </Panel>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Back onPress={onBack} />
      <View style={styles.heading}>
        <Copy kind="title" accessibilityRole="header">
          {signingUp ? 'Buat akun Arci' : 'Masuk ke Arci'}
        </Copy>
        <Copy>
          {signingUp
            ? 'Akun baru dimulai sebagai responden.'
            : 'Akses survei, jawaban, dan poin Anda.'}
        </Copy>
      </View>
      <Panel style={styles.form}>
        {authOptions.data?.demo ? (
          <Button
            label="Coba alur Google demo"
            icon={Globe}
            tone="soft"
            onPress={() => google(true)}
            busy={busy === 'demo'}
            disabled={Boolean(busy && busy !== 'demo')}
          />
        ) : (
          <>
            <Button
              label="Masuk dengan Google"
              icon={Globe}
              tone="secondary"
              onPress={() => google(false)}
              busy={busy === 'google'}
              disabled={
                !authOptions.data?.google || Boolean(busy && busy !== 'google')
              }
            />
            {busy === 'google' ? (
              <View style={styles.googleWait}>
                <Copy kind="small">
                  Selesaikan verifikasi di Google, lalu kembali ke Arci.
                </Copy>
                <Button
                  label="Batalkan masuk Google"
                  tone="plain"
                  onPress={() => googleAbort.current?.abort()}
                />
              </View>
            ) : authOptions.data && !authOptions.data.google ? (
              <Copy kind="small">
                Masuk Google belum tersedia di server ini.
              </Copy>
            ) : null}
          </>
        )}
        {signingUp && (
          <Field
            label="Nama lengkap"
            value={name}
            maxLength={80}
            onChangeText={setName}
            placeholder="Nama Anda"
            autoComplete="name"
          />
        )}
        <Field
          label="Alamat email"
          value={email}
          maxLength={254}
          onChangeText={setEmail}
          placeholder="anda@contoh.com"
          keyboardType="email-address"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Field
          label="Kata sandi"
          value={password}
          maxLength={128}
          onChangeText={setPassword}
          placeholder={signingUp ? 'Minimal 8 karakter' : 'Kata sandi Anda'}
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          onSubmitEditing={busy ? undefined : submit}
        />
        <ErrorBox message={error} />
        <Button
          label={signingUp ? 'Buat akun' : 'Masuk'}
          trailing={ArrowRight}
          busy={busy === 'credentials'}
          disabled={Boolean(busy && busy !== 'credentials')}
          onPress={submit}
        />
      </Panel>
      <View style={styles.switcher}>
        <Copy kind="small">
          {signingUp ? 'Sudah punya akun?' : 'Baru di Arci?'}
        </Copy>
        <Button
          label={signingUp ? 'Masuk' : 'Buat akun'}
          tone="plain"
          disabled={Boolean(busy)}
          onPress={() => {
            setMode(signingUp ? 'login' : 'register');
            setError('');
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 468, alignSelf: 'center', gap: 13 },
  heading: { gap: 7, marginBottom: 7 },
  form: { padding: 20, gap: 14 },
  googleWait: { alignItems: 'flex-start' },
  switcher: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
