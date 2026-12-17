import { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  CircleCheckBig,
  ClipboardList,
  Clock3,
  Coffee,
  Compass,
  Gift,
  Leaf,
  ScanSearch,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Users,
  WalletCards,
  Zap,
} from 'lucide-react-native';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import {
  categories,
  categoryLabels,
  minutesFor,
  type Activity,
  type Category,
  type Survey,
} from './domain';
import { heroArt } from './platform';
import {
  Button,
  colors,
  Copy,
  Empty,
  ErrorBox,
  Panel,
  Reward,
  Tile,
} from './ui';

const topicStyle = {
  Lifestyle: { icon: Leaf, color: '#177054', background: '#e4f6ec' },
  Technology: { icon: Smartphone, color: '#643ade', background: '#f0e9ff' },
  'Food & Drink': { icon: Coffee, color: '#a65326', background: '#fff0e4' },
  Shopping: { icon: ShoppingBag, color: '#225a9d', background: '#eaf3ff' },
  Community: { icon: Users, color: '#9c3f78', background: '#fae9f5' },
};

const steps = [
  {
    icon: ScanSearch,
    title: 'Pilih survei',
    detail: 'Temukan topik yang menarik bagi Anda.',
    color: '#643ade',
    background: '#f0eaff',
  },
  {
    icon: ClipboardList,
    title: 'Bagikan pendapat Anda',
    detail:
      'Jawab beberapa pertanyaan atau pilih jawaban dalam jajak pendapat.',
    color: '#225a9d',
    background: '#e9f3ff',
  },
  {
    icon: Gift,
    title: 'Kumpulkan poin',
    detail: 'Poin masuk ke saldo setelah jawaban dikirim.',
    color: '#94600a',
    background: '#fff3db',
  },
];

const quickPoll = (survey: Survey) =>
  survey.questions.length === 1 && survey.questions[0].type === 'choice';

export function TopicTile({ survey }: { survey: Survey }) {
  return <Tile {...topicStyle[survey.category]} />;
}

function SurveyCard({
  survey,
  completed,
  onPress,
}: {
  survey: Survey;
  completed: boolean;
  onPress: () => void;
}) {
  const minutes = minutesFor(survey);
  return (
    <Panel style={styles.card}>
      <View style={styles.cardTop}>
        <TopicTile survey={survey} />
        <Reward points={survey.points} />
      </View>
      <View style={styles.cardBody}>
        <Copy
          kind="label"
          style={[styles.topic, { color: topicStyle[survey.category].color }]}
        >
          {categoryLabels[survey.category]}
        </Copy>
        <Copy kind="heading">{survey.title}</Copy>
        <Copy kind="small" numberOfLines={2}>
          {survey.description}
        </Copy>
      </View>
      <View style={styles.cardBottom}>
        <View style={styles.inline}>
          {completed ? (
            <CircleCheckBig size={15} color={colors.green} />
          ) : (
            <Clock3 size={15} color={colors.faint} />
          )}
          <Copy kind="small" style={completed && { color: colors.green }}>
            {completed ? 'Selesai' : `${minutes} menit`}
          </Copy>
        </View>
        <Button
          label={
            completed
              ? 'Lihat survei'
              : quickPoll(survey)
              ? 'Ikuti jajak pendapat'
              : 'Mulai survei'
          }
          trailing={ChevronRight}
          tone="plain"
          onPress={onPress}
          style={styles.cardButton}
        />
      </View>
    </Panel>
  );
}

export function Discover({
  surveys,
  activity,
  signedIn,
  wide,
  compact,
  loading,
  error,
  onRetry,
  onServerSettings,
  onOpen,
  onRewards,
  onStudio,
  onBrowse,
  onListLayout,
}: {
  surveys: Survey[];
  activity: Activity;
  signedIn: boolean;
  wide: boolean;
  compact: boolean;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onServerSettings?: () => void;
  onOpen: (survey: Survey) => void;
  onRewards: () => void;
  onStudio: () => void;
  onBrowse: () => void;
  onListLayout: (event: LayoutChangeEvent) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'polls' | Category>('all');
  const filters: ('all' | 'polls' | Category)[] = [
    'all',
    'polls',
    ...categories.filter(
      category =>
        surveys.some(survey => survey.category === category) ||
        filter === category,
    ),
  ];
  const visible = surveys.filter(
    survey =>
      filter === 'all' ||
      (filter === 'polls' ? quickPoll(survey) : survey.category === filter),
  );
  const completed = new Set(activity.map(entry => entry.surveyId));
  const balance = activity.reduce((value, entry) => value + entry.points, 0);
  const filterChips = filters.map(item => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: filter === item }}
      key={item}
      onPress={() => setFilter(item)}
      style={({ pressed }) => [
        styles.chip,
        filter === item && styles.chipActive,
        pressed && { opacity: 0.7 },
      ]}
    >
      {item === 'all' && (
        <Compass
          size={15}
          color={filter === item ? colors.brandDark : colors.faint}
        />
      )}
      {item === 'polls' && (
        <Zap
          size={15}
          color={filter === item ? colors.brandDark : colors.faint}
        />
      )}
      <Copy
        kind="label"
        style={filter === item ? styles.chipActiveText : styles.chipText}
      >
        {item === 'all'
          ? 'Semua survei'
          : item === 'polls'
          ? 'Jajak pendapat'
          : categoryLabels[item]}
      </Copy>
    </Pressable>
  ));
  return (
    <View style={styles.page}>
      <View style={[styles.intro, compact && styles.compactIntro]}>
        <View style={styles.introCopy}>
          <Copy
            kind="title"
            accessibilityRole="header"
            style={compact && styles.compactHeading}
          >
            Jelajahi survei
          </Copy>
          <Copy>Temukan survei yang menarik atau ikuti jajak pendapat.</Copy>
        </View>
        {!compact && (
          <Button
            label="Studio Survei"
            icon={ChartNoAxesColumnIncreasing}
            trailing={ArrowRight}
            tone="secondary"
            onPress={onStudio}
          />
        )}
      </View>
      <View style={[styles.columns, wide && styles.wideColumns]}>
        <View style={styles.feed}>
          <View style={[styles.hero, compact && styles.compactHero]}>
            <Image
              accessible={false}
              source={heroArt}
              resizeMode="cover"
              style={[styles.heroArt, compact && styles.compactArt]}
            />
            <View
              style={[styles.heroContent, compact && styles.compactContent]}
            >
              <Copy
                kind="title"
                style={[styles.heroTitle, compact && styles.compactTitle]}
              >
                {compact
                  ? 'Isi survei.\nRaih poin.'
                  : 'Bagikan pendapat.\nRaih poin.'}
              </Copy>
              <Copy
                style={[
                  styles.heroDescription,
                  compact && styles.compactDescription,
                ]}
              >
                Poin muncul di menu Hadiah setelah Anda mengirim jawaban.
              </Copy>
              <Button
                label="Cari survei"
                trailing={ArrowDown}
                style={styles.heroButton}
                onPress={() => {
                  setFilter('all');
                  onBrowse();
                }}
              />
            </View>
          </View>

          <View style={styles.list} onLayout={onListLayout}>
            <View style={styles.listHeading}>
              <Copy kind="section" accessibilityRole="header">
                Survei tersedia
              </Copy>
              {!loading && !error && (
                <Copy kind="small">{visible.length} survei</Copy>
              )}
            </View>
            {compact ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.filterScroll}
                contentContainerStyle={[styles.filters, styles.compactFilters]}
              >
                {filterChips}
              </ScrollView>
            ) : (
              <View style={styles.filters}>{filterChips}</View>
            )}
            {error ? (
              <View style={styles.retry}>
                <ErrorBox message={error} />
                <Button
                  label="Coba lagi"
                  tone="secondary"
                  onPress={onRetry}
                  style={styles.start}
                />
                {onServerSettings && (
                  <Button
                    label="Pengaturan server"
                    tone="plain"
                    onPress={onServerSettings}
                    style={styles.start}
                  />
                )}
              </View>
            ) : loading ? (
              <Copy>Memuat survei…</Copy>
            ) : visible.length ? (
              <View style={styles.grid}>
                {visible.map(survey => (
                  <View
                    key={survey.id}
                    style={compact ? styles.fullCard : styles.halfCard}
                  >
                    <SurveyCard
                      survey={survey}
                      completed={completed.has(survey.id)}
                      onPress={() => onOpen(survey)}
                    />
                  </View>
                ))}
              </View>
            ) : (
              <Empty
                icon={ClipboardList}
                title="Belum ada survei"
                detail="Coba topik lain atau kembali nanti untuk melihat survei baru."
              />
            )}
          </View>
        </View>

        <View style={[styles.sidebar, wide && styles.wideSidebar]}>
          <Panel style={styles.balance}>
            <View style={styles.sidebarHeading}>
              <Tile icon={WalletCards} />
              <Copy kind="heading">Hadiah Anda</Copy>
            </View>
            <View style={styles.pointsRow}>
              <Copy kind="title" style={styles.points}>
                {balance.toLocaleString('id-ID')}
              </Copy>
              <Copy kind="label" style={styles.pointsLabel}>
                poin
              </Copy>
            </View>
            <Copy kind="small">
              {signedIn
                ? 'Selesaikan survei untuk menambah poin.'
                : 'Masuk untuk mendapatkan dan melihat poin Anda.'}
            </Copy>
            <Button
              label="Lihat hadiah"
              trailing={ArrowRight}
              tone="soft"
              style={styles.sidebarButton}
              onPress={onRewards}
            />
          </Panel>

          <Panel style={styles.steps}>
            <Copy kind="heading">Cara kerja</Copy>
            {steps.map(step => (
              <View key={step.title} style={styles.step}>
                <Tile {...step} size={18} />
                <View style={styles.stepCopy}>
                  <Copy kind="label">{step.title}</Copy>
                  <Copy kind="small" style={styles.stepDetail}>
                    {step.detail}
                  </Copy>
                </View>
              </View>
            ))}
          </Panel>

          {wide && (
            <View style={styles.sideNote}>
              <ShieldCheck size={15} color={colors.faint} />
              <Copy kind="small" style={styles.flex}>
                Anda dapat melihat pertanyaan dan data yang diminta sebelum
                mengirim jawaban.
              </Copy>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 26 },
  intro: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 14,
  },
  compactIntro: { alignItems: 'flex-start' },
  compactHeading: { fontSize: 29, lineHeight: 37 },
  retry: { gap: 10 },
  start: { alignSelf: 'flex-start' },
  flex: { flex: 1 },
  introCopy: { flex: 1, gap: 5 },
  columns: { gap: 22, alignItems: 'stretch' },
  wideColumns: { flexDirection: 'row', alignItems: 'flex-start' },
  feed: { flex: 1, minWidth: 0, gap: 27 },
  hero: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#e6ddfb',
    backgroundColor: '#ede7fc',
    minHeight: 237,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  compactHero: { minHeight: 222, borderRadius: 19 },
  heroArt: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 718,
    height: '100%',
  },
  compactArt: { width: '151%', right: -55, top: '8%', height: '84%' },
  heroContent: {
    paddingHorizontal: 29,
    paddingVertical: 21,
    alignItems: 'flex-start',
    gap: 10,
  },
  compactContent: { paddingHorizontal: 15, paddingVertical: 18 },
  heroTitle: {
    fontSize: 39,
    lineHeight: 46,
    color: '#281849',
    letterSpacing: -1.55,
  },
  compactTitle: {
    fontSize: 26,
    lineHeight: 31,
    maxWidth: '64%',
    letterSpacing: -0.95,
  },
  heroDescription: {
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 300,
    color: '#4f406c',
  },
  compactDescription: { fontSize: 13, lineHeight: 17, maxWidth: '55%' },
  heroButton: {
    paddingHorizontal: 13,
    minHeight: 39,
    borderRadius: 10,
    marginTop: 4,
  },
  list: { gap: 13 },
  listHeading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  filterScroll: { flexGrow: 0 },
  compactFilters: { flexWrap: 'nowrap', paddingBottom: 2 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingHorizontal: 11,
    paddingVertical: 5,
    gap: 5,
  },
  chipActive: { backgroundColor: colors.lavender, borderColor: '#dfd1ff' },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  chipActiveText: { color: colors.brandDark, fontSize: 12, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  fullCard: { width: '100%' },
  halfCard: { width: '49%', flexGrow: 1, flexBasis: '46%' },
  card: {
    padding: 15,
    gap: 12,
    flex: 1,
    boxShadow: '0px 3px 10px rgba(36, 20, 71, 0.025)',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardBody: { gap: 3, flex: 1 },
  topic: {
    fontSize: 11,
    letterSpacing: 0.35,
    textTransform: 'uppercase',
    fontWeight: '800',
  },
  cardBottom: {
    borderTopWidth: 1,
    borderColor: '#eeeaf4',
    paddingTop: 6,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardButton: { minHeight: 35, paddingVertical: 4, paddingRight: 0 },
  sidebar: { gap: 14 },
  wideSidebar: { width: 298 },
  balance: { padding: 17, gap: 9 },
  sidebarHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pointsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 2,
  },
  points: { color: '#332054', fontSize: 38, lineHeight: 45 },
  pointsLabel: { color: colors.brandDark },
  sidebarButton: { justifyContent: 'space-between', marginTop: 4 },
  steps: { padding: 17, gap: 16 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepCopy: { flex: 1, paddingTop: 1 },
  stepDetail: { marginTop: 2, lineHeight: 17 },
  sideNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: 9,
  },
});
