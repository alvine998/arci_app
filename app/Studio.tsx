import { useCallback, useRef, useState } from 'react';
import {
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  FilePenLine,
  Plus,
  Trash2,
  Users,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { api, errorMessage } from './api';
import { TopicTile } from './Discover';
import {
  categories,
  categoryLabels,
  profileFields,
  profileLabels,
  type Account,
  type Category,
  type ProfileField,
  type Question,
  type StudioSurvey,
  type Survey,
  type SurveyDraft,
  type SurveyResults,
} from './domain';
import {
  Back,
  Button,
  Choice,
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
import { useRemote } from './useRemote';

export function Studio({
  token,
  account,
  onNew,
  onView,
}: {
  token: string;
  account: Account;
  onNew: () => void;
  onView: (id: string) => void;
}) {
  const load = useCallback(
    () => api<StudioSurvey[]>('/studio', { token }),
    [token],
  );
  const remote = useRemote(load);
  const surveys = remote.data ?? [];
  const stats = [
    { title: 'Survei terbit', value: surveys.length, icon: ClipboardList },
    {
      title: 'Menerima jawaban',
      value: surveys.filter(item => item.active).length,
      icon: FilePenLine,
    },
    {
      title: 'Total jawaban',
      value: surveys.reduce((sum, item) => sum + item.responseCount, 0),
      icon: Users,
    },
  ];
  return (
    <View style={styles.gap}>
      <View style={styles.split}>
        <View style={styles.heading}>
          <Copy kind="title" accessibilityRole="header">
            Studio Survei
          </Copy>
          <Copy>
            {account.role === 'company' ? account.company : account.name} ·{' '}
            {account.role === 'company'
              ? 'Pembuat survei perusahaan'
              : 'Pembuat survei individu'}
          </Copy>
        </View>
        <Button label="Buat survei" icon={Plus} onPress={onNew} />
      </View>
      {remote.data && (
        <View style={styles.stats}>
          {stats.map(stat => (
            <Panel key={stat.title} style={styles.stat}>
              <Tile icon={stat.icon} />
              <Copy kind="section">{stat.value}</Copy>
              <Copy kind="small">{stat.title}</Copy>
            </Panel>
          ))}
        </View>
      )}
      <Copy kind="section">Survei Anda</Copy>
      <ErrorBox message={remote.error} />
      {Boolean(remote.error) && (
        <Button
          label="Coba lagi"
          tone="secondary"
          onPress={remote.reload}
          style={styles.start}
        />
      )}
      {remote.loading && !remote.data && <Copy>Memuat survei Anda…</Copy>}
      {remote.data &&
        (surveys.length === 0 ? (
          <Empty
            icon={ClipboardList}
            title="Terbitkan survei pertama Anda"
            detail="Buat jajak pendapat atau survei, tentukan jumlah poin, dan kumpulkan jawaban."
          >
            <Button label="Buat survei" icon={Plus} onPress={onNew} />
          </Empty>
        ) : (
          <View style={styles.gapSmall}>
            {surveys.map(survey => (
              <Panel key={survey.id} style={styles.surveyRow}>
                <TopicTile survey={survey} />
                <View style={styles.flex}>
                  <Copy kind="heading">{survey.title}</Copy>
                  <Copy kind="small">
                    {survey.active ? 'Dibuka' : 'Ditutup'} ·{' '}
                    {survey.responseCount} jawaban
                  </Copy>
                </View>
                <Button
                  label="Lihat hasil"
                  trailing={ArrowRight}
                  tone="soft"
                  onPress={() => onView(survey.id)}
                />
              </Panel>
            ))}
          </View>
        ))}
    </View>
  );
}

type EditableQuestion = Question & { key: number };

export function CreateSurvey({
  token,
  onBack,
  onPublished,
}: {
  token: string;
  onBack: () => void;
  onPublished: (survey: Survey) => void;
}) {
  const nextKey = useRef(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('Lifestyle');
  const [points, setPoints] = useState('100');
  const [questions, setQuestions] = useState<EditableQuestion[]>([
    { key: 0, prompt: '', type: 'choice', options: ['', ''] },
  ]);
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(key: number, value: Partial<Question>) {
    setQuestions(current =>
      current.map(item => (item.key === key ? { ...item, ...value } : item)),
    );
  }

  async function publish() {
    const definition: SurveyDraft = {
      title,
      description,
      category,
      points: Number(points),
      fields,
      questions: questions.map(item => ({
        prompt: item.prompt,
        type: item.type,
        options: item.type === 'choice' ? item.options : [],
      })),
    };
    if (
      !title.trim() ||
      !description.trim() ||
      !Number.isInteger(definition.points) ||
      definition.points < 1 ||
      definition.points > 10000
    ) {
      setError(
        'Masukkan judul, deskripsi, dan hadiah antara 1 dan 10.000 poin.',
      );
      return;
    }
    if (
      definition.questions.some(
        item =>
          !item.prompt.trim() || item.options.some(option => !option.trim()),
      )
    ) {
      setError('Isi setiap pertanyaan dan semua opsi jawabannya.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const survey = await api<Survey>('/studio', {
        method: 'POST',
        token,
        body: definition,
      });
      onPublished(survey);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.formWrap}>
      <Back onPress={onBack} />
      <View style={styles.gapSmall}>
        <Copy kind="title" accessibilityRole="header">
          Buat survei atau jajak pendapat
        </Copy>
        <Copy>
          Jajak pendapat berisi satu pertanyaan pilihan ganda. Tambahkan
          pertanyaan lain untuk membuat survei.
        </Copy>
      </View>
      <Panel style={styles.form}>
        <Copy kind="section">Detail survei</Copy>
        <Field
          label="Judul survei"
          value={title}
          onChangeText={setTitle}
          maxLength={90}
          placeholder="Tulis judul survei yang jelas"
        />
        <Field
          label="Deskripsi"
          value={description}
          onChangeText={setDescription}
          maxLength={600}
          multiline
          placeholder="Jelaskan tujuan survei kepada responden"
        />
        <View style={styles.gapSmall} accessibilityRole="radiogroup">
          <Copy kind="label">Topik</Copy>
          <View style={styles.wrapRow}>
            {categories.map(item => (
              <Choice
                key={item}
                label={categoryLabels[item]}
                selected={category === item}
                onPress={() => setCategory(item)}
              />
            ))}
          </View>
        </View>
        <Field
          label="Poin per jawaban"
          value={points}
          onChangeText={value => setPoints(value.replace(/\D/g, ''))}
          maxLength={5}
          keyboardType="number-pad"
          placeholder="100"
        />
      </Panel>
      <Copy kind="section">Pertanyaan</Copy>
      {questions.map((item, index) => (
        <Panel key={item.key} style={styles.form}>
          <View style={styles.split}>
            <Copy kind="heading">Pertanyaan {index + 1}</Copy>
            {questions.length > 1 && (
              <Button
                label="Hapus"
                icon={Trash2}
                tone="plain"
                onPress={() =>
                  setQuestions(current =>
                    current.filter(entry => entry.key !== item.key),
                  )
                }
              />
            )}
          </View>
          <Field
            label="Teks pertanyaan"
            value={item.prompt}
            onChangeText={value => update(item.key, { prompt: value })}
            placeholder="Apa yang ingin Anda tanyakan?"
            maxLength={240}
          />
          <View accessibilityRole="radiogroup" style={styles.wrapRow}>
            <Choice
              label="Pilihan ganda"
              selected={item.type === 'choice'}
              onPress={() => update(item.key, { type: 'choice' })}
            />
            <Choice
              label="Jawaban tertulis"
              selected={item.type === 'text'}
              onPress={() => update(item.key, { type: 'text' })}
            />
          </View>
          {item.type === 'choice' && (
            <>
              {item.options.map((option, optionIndex) => (
                <Field
                  key={optionIndex}
                  label={`Opsi ${optionIndex + 1}`}
                  value={option}
                  maxLength={120}
                  onChangeText={value =>
                    update(item.key, {
                      options: item.options.map((entry, entryIndex) =>
                        entryIndex === optionIndex ? value : entry,
                      ),
                    })
                  }
                />
              ))}
              <View style={styles.wrapRow}>
                {item.options.length < 8 && (
                  <Button
                    label="Tambah opsi"
                    icon={Plus}
                    tone="soft"
                    onPress={() =>
                      update(item.key, { options: [...item.options, ''] })
                    }
                  />
                )}
                {item.options.length > 2 && (
                  <Button
                    label="Hapus opsi terakhir"
                    tone="plain"
                    onPress={() =>
                      update(item.key, { options: item.options.slice(0, -1) })
                    }
                  />
                )}
              </View>
            </>
          )}
        </Panel>
      ))}
      {questions.length < 20 && (
        <Button
          label="Tambah pertanyaan"
          icon={Plus}
          tone="secondary"
          style={styles.start}
          onPress={() => {
            const key = nextKey.current++;
            setQuestions(current => [
              ...current,
              { key, prompt: '', type: 'choice', options: ['', ''] },
            ]);
          }}
        />
      )}
      <Panel style={styles.form}>
        <Copy kind="heading">Data responden opsional</Copy>
        <Copy>
          Responden dapat memilih data yang ingin dibagikan kepada Anda.
        </Copy>
        <View style={styles.wrapRow}>
          {profileFields.map(field => (
            <Choice
              key={field}
              label={profileLabels[field]}
              checkbox
              selected={fields.includes(field)}
              onPress={() =>
                setFields(current =>
                  current.includes(field)
                    ? current.filter(entry => entry !== field)
                    : [...current, field],
                )
              }
            />
          ))}
        </View>
      </Panel>
      <ErrorBox message={error} />
      <Button
        label="Terbitkan survei"
        trailing={ArrowRight}
        onPress={publish}
        busy={busy}
        style={styles.start}
      />
    </View>
  );
}

export function Results({
  id,
  token,
  onBack,
}: {
  id: string;
  token: string;
  onBack: () => void;
}) {
  const load = useCallback(
    () => api<SurveyResults>(`/studio/${id}`, { token }),
    [id, token],
  );
  const remote = useRemote(load);
  const [tab, setTab] = useState<'summary' | 'responses'>('summary');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [limit, setLimit] = useState(10);
  const data = remote.data;

  async function flipStatus() {
    if (!data) {
      return;
    }
    setBusy(true);
    setActionError('');
    try {
      const survey = await api<Survey>(`/studio/${id}`, {
        method: 'PATCH',
        token,
        body: { active: !data.survey.active },
      });
      remote.setData({ ...data, survey });
    } catch (failure) {
      setActionError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.formWrap}>
      <Back onPress={onBack} />
      <ErrorBox message={remote.error || actionError} />
      {Boolean(remote.error) && (
        <Button
          label="Coba lagi"
          tone="secondary"
          style={styles.start}
          onPress={remote.reload}
        />
      )}
      {remote.loading && !data && <Copy>Memuat hasil…</Copy>}
      {data && (
        <>
          <Panel style={styles.form}>
            <View style={styles.split}>
              <TopicTile survey={data.survey} />
              <Reward points={data.survey.points} />
            </View>
            <Copy kind="title" accessibilityRole="header">
              {data.survey.title}
            </Copy>
            <Copy>
              {data.submissions.length} jawaban ·{' '}
              {data.survey.active ? 'Menerima jawaban' : 'Ditutup'}
            </Copy>
            <View style={styles.wrapRow}>
              <Button
                label={
                  data.survey.active ? 'Tutup survei' : 'Buka kembali survei'
                }
                tone="secondary"
                onPress={flipStatus}
                busy={busy}
              />
              <Button
                label="Perbarui hasil"
                tone="plain"
                busy={remote.loading && !busy}
                disabled={busy}
                onPress={remote.reload}
              />
            </View>
          </Panel>
          <View style={styles.wrapRow}>
            <Button
              label="Ringkasan"
              tone={tab === 'summary' ? 'soft' : 'secondary'}
              onPress={() => setTab('summary')}
            />
            <Button
              label="Jawaban per responden"
              tone={tab === 'responses' ? 'soft' : 'secondary'}
              onPress={() => setTab('responses')}
            />
          </View>
          {data.submissions.length === 0 ? (
            <Empty
              icon={ChartNoAxesColumnIncreasing}
              title="Belum ada jawaban"
              detail="Hasil muncul di sini setelah responden mengirim jawaban."
            />
          ) : tab === 'summary' ? (
            data.survey.questions.map((question, index) => (
              <Panel key={index} style={styles.form}>
                <Copy kind="heading">
                  {index + 1}. {question.prompt}
                </Copy>
                {question.type === 'text' ? (
                  <Button
                    label="Baca jawaban tertulis"
                    trailing={ArrowRight}
                    tone="plain"
                    style={styles.start}
                    onPress={() => setTab('responses')}
                  />
                ) : (
                  question.options.map(option => {
                    const count = data.submissions.filter(
                      submission => submission.answers[index] === option,
                    ).length;
                    const percent = Math.round(
                      (count / data.submissions.length) * 100,
                    );
                    return (
                      <View key={option} style={styles.gapSmall}>
                        <View style={styles.split}>
                          <Copy kind="label" style={styles.flex}>
                            {option}
                          </Copy>
                          <Copy kind="small">
                            {count} · {percent}%
                          </Copy>
                        </View>
                        <View style={styles.bar}>
                          <View
                            style={[styles.barFill, { width: `${percent}%` }]}
                          />
                        </View>
                      </View>
                    );
                  })
                )}
              </Panel>
            ))
          ) : (
            <>
              {data.submissions.slice(0, limit).map((submission, index) => (
                <Panel key={submission.id} style={styles.form}>
                  <View style={styles.split}>
                    <Copy kind="heading">
                      Jawaban {data.submissions.length - index}
                    </Copy>
                    <Copy kind="small">{dateLabel(submission.createdAt)}</Copy>
                  </View>
                  {submission.answers.map((answer, answerIndex) => (
                    <View key={answerIndex} style={styles.answer}>
                      <Copy kind="label">
                        {data.survey.questions[answerIndex].prompt}
                      </Copy>
                      <Copy>{answer}</Copy>
                    </View>
                  ))}
                  {Object.entries(submission.profile).map(([field, value]) => (
                    <View key={field} style={styles.answer}>
                      <Copy kind="label">
                        {profileLabels[field as ProfileField]}
                      </Copy>
                      <Copy>{value}</Copy>
                    </View>
                  ))}
                  {!Object.keys(submission.profile).length && (
                    <Copy kind="small">
                      Responden tidak membagikan data profil.
                    </Copy>
                  )}
                </Panel>
              ))}
              {limit < data.submissions.length && (
                <Button
                  label="Tampilkan jawaban lainnya"
                  tone="secondary"
                  onPress={() => setLimit(current => current + 10)}
                />
              )}
            </>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 18 },
  gapSmall: { gap: 8 },
  split: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 9,
  },
  heading: { flexGrow: 1, gap: 4 },
  flex: { flex: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flex: 1, minWidth: 104, padding: 13, gap: 5 },
  surveyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 11,
    padding: 14,
  },
  form: { padding: 17, gap: 13 },
  formWrap: { width: '100%', maxWidth: 750, alignSelf: 'center', gap: 13 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  start: { alignSelf: 'flex-start' },
  bar: {
    height: 8,
    borderRadius: 8,
    backgroundColor: colors.lavender,
    overflow: 'hidden',
  },
  barFill: { backgroundColor: colors.brand, height: '100%' },
  answer: {
    gap: 3,
    borderTopWidth: 1,
    borderColor: colors.line,
    paddingTop: 9,
  },
});
