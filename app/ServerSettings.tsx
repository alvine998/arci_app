import { useState } from 'react';
import { ArrowRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { errorMessage } from './api';
import { getServerOrigin, saveServerOrigin } from './connection';
import { Back, Button, Copy, ErrorBox, Field, Panel } from './ui';

export function ServerSettings({
  onBack,
  onConnect,
}: {
  onBack: () => void;
  onConnect: () => void;
}) {
  const [address, setAddress] = useState(getServerOrigin);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function connect() {
    setBusy(true);
    setError('');
    try {
      await saveServerOrigin(address);
      onConnect();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.page}>
      <Back onPress={onBack} />
      <Copy kind="title" accessibilityRole="header">
        Pengaturan server
      </Copy>
      <Copy>
        Hubungkan aplikasi ke server Arci yang menyimpan akun, survei, dan poin
        Anda.
      </Copy>
      <Panel style={styles.form}>
        <Field
          label="Alamat server Arci"
          value={address}
          maxLength={270}
          onChangeText={setAddress}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          placeholder="http://192.168.1.10:3000"
          onSubmitEditing={busy ? undefined : connect}
        />
        <Copy kind="small">
          Hubungkan ponsel dan komputer ke Wi-Fi yang sama, lalu masukkan alamat
          IP lokal komputer dengan port 3000.
        </Copy>
        <ErrorBox message={error} />
        <Button
          label="Hubungkan"
          trailing={ArrowRight}
          onPress={connect}
          busy={busy}
        />
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 500, alignSelf: 'center', gap: 11 },
  form: { padding: 18, gap: 12 },
});
