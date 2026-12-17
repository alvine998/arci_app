import { useState } from 'react';
import { ArrowRight, LogOut } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { api, errorMessage } from './api';
import type { Account, Gender } from './domain';
import { POLICY_VERSION, privacyPolicy, termsOfUse } from './policies';
import { Button, Choice, Copy, ErrorBox, Field, Panel } from './ui';

const genderOptions: { value: Gender; label: string }[] = [
  { value: 'female', label: 'Perempuan' },
  { value: 'male', label: 'Laki-laki' },
  { value: 'other', label: 'Lainnya' },
  { value: 'prefer_not_to_say', label: 'Memilih untuk tidak menyebutkan' },
];

export function Onboarding({
  account,
  token,
  onComplete,
  onLogout,
}: {
  account: Account;
  token: string;
  onComplete: (account: Account) => void;
  onLogout: () => Promise<void>;
}) {
  const [name, setName] = useState(account.name);
  const [phone, setPhone] = useState(account.phone);
  const [gender, setGender] = useState(account.gender);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [expanded, setExpanded] = useState<string>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function complete() {
    if (
      !name.trim() ||
      !phone.trim() ||
      !gender ||
      !privacyAccepted ||
      !termsAccepted
    ) {
      setError(
        'Lengkapi profil dan centang kedua persetujuan untuk melanjutkan.',
      );
      return;
    }
    setSaving(true);
    setError('');
    try {
      onComplete(
        await api<Account>('/account/onboarding', {
          method: 'PUT',
          token,
          body: {
            name,
            phone,
            gender,
            privacyAccepted,
            termsAccepted,
            policyVersion: POLICY_VERSION,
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
    <View style={styles.wrap}>
      <Copy kind="title" accessibilityRole="header">
        Lengkapi profil
      </Copy>
      <Copy>
        Tambahkan informasi ini untuk mulai menggunakan Arci sebagai responden.
      </Copy>
      <Panel style={styles.form}>
        <Field
          label="Nama lengkap"
          value={name}
          onChangeText={setName}
          maxLength={80}
          placeholder="Nama Anda"
          autoComplete="name"
        />
        <Field
          label="Nomor ponsel"
          value={phone}
          onChangeText={setPhone}
          maxLength={30}
          placeholder="081234567890"
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        <View accessibilityRole="radiogroup" style={styles.options}>
          <Copy kind="label">Jenis kelamin</Copy>
          {genderOptions.map(option => (
            <Choice
              key={option.value}
              label={option.label}
              selected={gender === option.value}
              onPress={() => setGender(option.value)}
            />
          ))}
        </View>
        <View style={styles.options}>
          {[
            {
              policy: privacyPolicy,
              accepted: privacyAccepted,
              toggle: setPrivacyAccepted,
            },
            {
              policy: termsOfUse,
              accepted: termsAccepted,
              toggle: setTermsAccepted,
            },
          ].map(({ policy, accepted, toggle }) => (
            <View key={policy.title} style={styles.options}>
              <Button
                label={
                  expanded === policy.title
                    ? `Tutup ${policy.title}`
                    : `Baca ${policy.title}`
                }
                tone="plain"
                style={styles.start}
                onPress={() =>
                  setExpanded(current =>
                    current === policy.title ? undefined : policy.title,
                  )
                }
              />
              {expanded === policy.title &&
                policy.paragraphs.map(paragraph => (
                  <Copy key={paragraph} kind="small">
                    {paragraph}
                  </Copy>
                ))}
              <Choice
                label={`Saya menyetujui ${policy.title}`}
                selected={accepted}
                checkbox
                onPress={() => toggle(current => !current)}
              />
            </View>
          ))}
        </View>
        <ErrorBox message={error} />
        <Button
          label="Simpan dan lanjutkan"
          trailing={ArrowRight}
          onPress={complete}
          busy={saving}
        />
      </Panel>
      <Button
        label="Keluar"
        icon={LogOut}
        tone="plain"
        disabled={saving}
        style={styles.start}
        onPress={() => {
          onLogout().catch(failure => setError(errorMessage(failure)));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: 13 },
  form: { padding: 18, gap: 14 },
  options: { gap: 7 },
  start: { alignSelf: 'flex-start' },
});
