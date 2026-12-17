import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  ShieldCheck,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { api, errorMessage } from './api';
import { TopicTile } from './Discover';
import {
  categoryLabels,
  minutesFor,
  profileLabels,
  type Account,
  type Activity,
  type ProfileField,
  type Survey,
} from './domain';
import {
  Back,
  Button,
  Choice,
  colors,
  Copy,
  ErrorBox,
  Field,
  Panel,
  Reward,
  Tile,
} from './ui';

export function Participate({
  survey,
  token,
  account,
  existing,
  onBack,
  onSignIn,
  onComplete,
  onRewards,
  onAdvance,
}: {
  survey: Survey;
  token?: string;
  account?: Account;
  existing?: Activity[number];
  onBack: () => void;
  onSignIn: () => void;
  onComplete: (item: Activity[number]) => void;
  onRewards: () => void;
  onAdvance: () => void;
}) {
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState<string[]>([]);
  const [shared, setShared] = useState<ProfileField[]>([]);
  const [city, setCity] = useState(account?.city ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const count = survey.questions.length;
  const question = survey.questions[step];
  const poll = count === 1 && survey.questions[0].type === 'choice';
  const lastStep = count - (survey.fields.length ? 0 : 1);

  function updateAnswer(value: string) {
    setAnswers(previous => {
      const next = [...previous];
      next[step] = value;
      return next;
    });
    setError('');
  }

  async function advance() {
    if (question && !answers[step]?.trim()) {
      setError('Jawab pertanyaan ini untuk melanjutkan.');
      return;
    }
    if (step < lastStep) {
      setStep(step + 1);
      setError('');
      onAdvance();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const item = await api<Activity[number]>(
        `/surveys/${survey.id}/responses`,
        {
          method: 'POST',
          token,
          body: { answers, share: shared, city },
        },
      );
      onComplete(item);
      onAdvance();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (existing) {
    return (
      <View style={styles.wrap}>
        <Back onPress={onBack} />
        <Panel style={styles.complete}>
          <Tile icon={Check} color={colors.green} background="#e4f6ec" />
          <Copy kind="title" style={styles.center}>
            Jawaban terkirim
          </Copy>
          <Copy style={styles.center}>
            Anda mendapat {existing.points.toLocaleString('id-ID')} poin setelah
            menyelesaikan {survey.title}.
          </Copy>
          <Reward points={existing.points} />
          <Button
            label="Lihat hadiah"
            trailing={ArrowRight}
            onPress={onRewards}
          />
          <Button
            label="Jelajahi survei lainnya"
            tone="plain"
            onPress={onBack}
          />
        </Panel>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Back onPress={onBack} />
      <Panel style={styles.panel}>
        <View style={styles.top}>
          <TopicTile survey={survey} />
          <Reward points={survey.points} />
        </View>
        <View style={styles.heading}>
          <Copy kind="title" accessibilityRole="header">
            {survey.title}
          </Copy>
          <Copy kind="small">
            Oleh {survey.publisher} · {categoryLabels[survey.category]}
          </Copy>
        </View>

        {step < 0 ? (
          <>
            <Copy>{survey.description}</Copy>
            <View style={styles.metadata}>
              <Clock3 size={17} color={colors.brand} />
              <Copy kind="label">
                {minutesFor(survey)} menit · {count} pertanyaan
              </Copy>
            </View>
            {survey.fields.length > 0 && (
              <View style={styles.metadata}>
                <ShieldCheck size={18} color={colors.brand} />
                <Copy kind="small" style={styles.flex}>
                  {survey.publisher} meminta data profil secara opsional. Anda
                  dapat memilih data yang ingin dibagikan sebelum mengirim
                  jawaban.
                </Copy>
              </View>
            )}
            <Button
              label={
                token
                  ? poll
                    ? 'Mulai jajak pendapat'
                    : 'Mulai survei'
                  : poll
                  ? 'Masuk untuk memilih'
                  : 'Masuk untuk mengisi survei'
              }
              trailing={ArrowRight}
              onPress={
                token
                  ? () => {
                      setStep(0);
                      onAdvance();
                    }
                  : onSignIn
              }
            />
          </>
        ) : (
          <>
            <View style={styles.progressBlock}>
              <Copy kind="label">
                {question
                  ? `Pertanyaan ${step + 1} dari ${count}`
                  : 'Data profil opsional'}
              </Copy>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.round(
                        ((step + 1) / (lastStep + 1)) * 100,
                      )}%`,
                    },
                  ]}
                />
              </View>
            </View>
            {question ? (
              <View style={styles.items}>
                <Copy kind="section">{question.prompt}</Copy>
                {question.type === 'choice' ? (
                  <View accessibilityRole="radiogroup" style={styles.items}>
                    {question.options.map((option, index) => (
                      <Choice
                        key={option}
                        label={question.optionLabels?.[index] ?? option}
                        selected={answers[step] === option}
                        onPress={() => updateAnswer(option)}
                      />
                    ))}
                  </View>
                ) : (
                  <Field
                    label="Jawaban Anda"
                    multiline
                    value={answers[step] ?? ''}
                    maxLength={1500}
                    placeholder="Tulis jawaban Anda"
                    onChangeText={updateAnswer}
                  />
                )}
              </View>
            ) : (
              <View style={styles.items}>
                <Copy>
                  Pilih data profil yang boleh dilihat oleh {survey.publisher}{' '}
                  bersama jawaban Anda. Jumlah poin tetap sama.
                </Copy>
                {survey.fields.map(field => {
                  const value =
                    field === 'city' ? city.trim() : account?.[field];
                  return (
                    <Choice
                      key={field}
                      checkbox
                      selected={shared.includes(field)}
                      label={
                        value
                          ? `Bagikan ${profileLabels[
                              field
                            ].toLowerCase()} · ${value}`
                          : `Bagikan ${profileLabels[field].toLowerCase()}`
                      }
                      onPress={() => {
                        setShared(current =>
                          current.includes(field)
                            ? current.filter(entry => entry !== field)
                            : [...current, field],
                        );
                        setError('');
                      }}
                    />
                  );
                })}
                {shared.includes('city') && (
                  <Field
                    label="Kota"
                    maxLength={100}
                    value={city}
                    onChangeText={setCity}
                    placeholder="Masukkan kota Anda"
                  />
                )}
              </View>
            )}
            <ErrorBox message={error} />
            <View style={styles.controls}>
              <Button
                label="Sebelumnya"
                icon={ArrowLeft}
                tone="secondary"
                disabled={busy}
                onPress={() => {
                  setStep(step - 1);
                  setError('');
                  onAdvance();
                }}
              />
              <Button
                label={
                  step === lastStep
                    ? poll
                      ? 'Kirim pilihan'
                      : 'Kirim jawaban'
                    : 'Berikutnya'
                }
                trailing={ArrowRight}
                busy={busy}
                onPress={advance}
              />
            </View>
          </>
        )}
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  heading: { gap: 4 },
  wrap: { width: '100%', maxWidth: 660, alignSelf: 'center', gap: 10 },
  panel: { padding: 20, gap: 17 },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  metadata: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.lavender,
  },
  progressBlock: { gap: 6 },
  track: {
    width: '100%',
    height: 6,
    backgroundColor: colors.lavender,
    borderRadius: 6,
  },
  fill: { height: '100%', backgroundColor: colors.brand, borderRadius: 6 },
  items: { gap: 9 },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 7,
  },
  complete: { alignItems: 'center', padding: 27, gap: 12 },
  center: { textAlign: 'center' },
});
