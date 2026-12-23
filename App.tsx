import {
  type ComponentRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  Compass,
  Gift,
  Server,
  UserRound,
} from 'lucide-react-native';
import {
  Animated,
  BackHandler,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { ActivityPage, Profile } from './app/Account';
import { api, errorMessage, onSessionExpired, RequestError } from './app/api';
import { Auth, type AuthMode, type Session } from './app/Auth';
import { getSessionKey, restoreServerOrigin } from './app/connection';
import { Discover } from './app/Discover';
import {
  calculateBalance,
  type Account,
  type Activity,
  type RewardItem,
  type RewardRedemption,
  type RewardRule,
  type Survey,
} from './app/domain';
import { Participate } from './app/Participate';
import { Onboarding } from './app/Onboarding';
import {
  canConfigureServer,
  mainLogo,
  secondaryLogo,
  tokenStorage,
} from './app/platform';
import { RewardsPage } from './app/Rewards';
import { ServerSettings } from './app/ServerSettings';
import { CreateSurvey, Results, Studio } from './app/Studio';
import { ReviewApplications, Surveyor } from './app/Surveyor';
import { Button, colors, Copy, ErrorBox } from './app/ui';
import { UserGuide } from './app/UserGuide';
import { useRemote } from './app/useRemote';

type Tab = 'explore' | 'activity' | 'rewards' | 'profile' | 'studio';
type Route =
  | { name: Tab }
  | { name: 'auth'; mode: AuthMode; back: Route }
  | { name: 'apply' | 'review' }
  | { name: 'server'; back: Route }
  | { name: 'survey'; survey: Survey }
  | { name: 'guide'; back: 'explore' | 'profile' }
  | { name: 'create' }
  | { name: 'results'; id: string };

const respondentTabs = [
  { name: 'explore', label: 'Jelajahi', icon: Compass },
  { name: 'activity', label: 'Aktivitas', icon: ClipboardList },
  { name: 'rewards', label: 'Hadiah', icon: Gift },
] as const;
const surveyorTabs = [
  { name: 'studio', label: 'Studio', icon: ChartNoAxesColumnIncreasing },
] as const;
const profileTab = {
  name: 'profile',
  label: 'Profil',
  icon: UserRound,
} as const;
const loadCatalog = () => api<Survey[]>('/surveys');
const loadRewards = () => api<RewardItem[]>('/rewards');
const loadRewardRules = () => api<RewardRule[]>('/reward-rules');

// The login screen can be opened from a route that needs a session (for
// example the Profil tab or "Buat survei"). Cancelling login must not return
// to one of those routes while signed out, otherwise the screen is blank.
export function safeBack(back: Route, signedIn: boolean): Route {
  if (
    !signedIn &&
    (back.name === 'profile' ||
      back.name === 'apply' ||
      back.name === 'review' ||
      back.name === 'studio' ||
      back.name === 'create' ||
      back.name === 'results')
  ) {
    return { name: 'explore' };
  }
  return back;
}

function SplashScreen() {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1050,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
        isInteraction: false,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [progress]);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 180],
  });
  return (
    <View style={styles.splash}>
      <Image
        source={secondaryLogo}
        accessibilityLabel="Arci"
        resizeMode="contain"
        style={styles.splashLogo}
      />
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Memuat aplikasi"
        style={styles.splashTrack}
      >
        <Animated.View
          style={[styles.splashBar, { transform: [{ translateX }] }]}
        />
      </View>
    </View>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 650;
  const wide = width >= 1000;
  const [session, setSession] = useState<Session>();
  const [route, setRoute] = useState<Route>({ name: 'explore' });
  const [restoring, setRestoring] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1200);
    return () => clearTimeout(timer);
  }, []);
  const [restoreError, setRestoreError] = useState('');
  const [bootRevision, setBootRevision] = useState(0);
  const [storageNotice, setStorageNotice] = useState('');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const surveyListY = useRef(0);
  const surveyor = Boolean(session && session.account.role !== 'respondent');
  const needsProfile = Boolean(session && !session.account.profileComplete);
  const token = session?.token;

  useEffect(() => {
    let current = true;
    setRestoring(true);
    setRestoreError('');
    async function restore() {
      try {
        await restoreServerOrigin();
        const saved = await tokenStorage.getItem(getSessionKey());
        if (!saved) {
          return;
        }
        const controller = new AbortController();
        const timeout = canConfigureServer
          ? setTimeout(() => controller.abort(), 8000)
          : undefined;
        const account = await api<Account>('/account', {
          token: saved,
          signal: controller.signal,
        }).finally(() => clearTimeout(timeout));
        if (current) {
          setSession({ token: saved, account });
        }
      } catch (failure) {
        if (failure instanceof RequestError && failure.status === 401) {
          await tokenStorage.removeItem(getSessionKey()).catch(() => undefined);
        } else if (current) {
          setRestoreError(errorMessage(failure));
        }
      } finally {
        if (current) {
          setRestoring(false);
        }
      }
    }
    restore();
    return () => {
      current = false;
    };
  }, [bootRevision]);

  const catalog = useRemote(restoring ? null : loadCatalog);
  const rewardsCatalog = useRemote(restoring ? null : loadRewards);
  const rewardRules = useRemote(restoring ? null : loadRewardRules);
  const loadActivity = useCallback(
    () => api<Activity>('/activity', { token }),
    [token],
  );
  const activity = useRemote(
    token && !needsProfile && !restoring ? loadActivity : null,
  );
  const loadRedemptions = useCallback(
    () => api<RewardRedemption[]>('/rewards/redemptions', { token }),
    [token],
  );
  const redemptions = useRemote(
    token && !needsProfile && !restoring ? loadRedemptions : null,
  );

  const scrollToTop = useCallback(
    () => scroll.current?.scrollTo({ y: 0, animated: false }),
    [],
  );
  useEffect(() => {
    if (!token) {
      return;
    }
    const sessionKey = getSessionKey();
    return onSessionExpired(expired => {
      if (expired !== token) {
        return;
      }
      tokenStorage.removeItem(sessionKey).catch(() => undefined);
      setSession(undefined);
      setStorageNotice('Sesi berakhir. Masuk kembali untuk melanjutkan.');
      setRoute({ name: 'explore' });
      scrollToTop();
    });
  }, [token, scrollToTop]);

  function change(next: Route) {
    setRoute(next);
    scrollToTop();
  }
  function navigate(name: Tab) {
    if (name === 'profile' && !session) {
      change({
        name: 'auth',
        mode: 'login',
        back: { name: 'profile' },
      });
      return;
    }
    if (name === 'explore') {
      catalog.reload();
    }
    if (name === 'activity' || name === 'rewards') {
      activity.reload();
    }
    if (name === 'rewards') {
      rewardsCatalog.reload();
      rewardRules.reload();
      if (token && !needsProfile) {
        redemptions.reload();
      }
    }
    change({ name });
  }
  function signIn(back: Route, mode: AuthMode = 'login') {
    change({ name: 'auth', mode, back });
  }
  function requestStudio() {
    if (session) {
      change({ name: surveyor ? 'studio' : 'apply' });
    } else {
      signIn({ name: 'apply' });
    }
  }
  function updateAccount(account: Account) {
    setSession(current => current && { ...current, account });
  }
  async function openReviewedStudio() {
    const account = await api<Account>('/account', { token });
    updateAccount(account);
    if (account.role === 'respondent') {
      throw new Error('Akses pembuat survei belum aktif.');
    }
    change({ name: 'studio' });
  }
  function openServerSettings() {
    change({ name: 'server', back: route });
  }
  function switchServer() {
    setSession(undefined);
    setStorageNotice('');
    setRestoring(true);
    activity.setData(undefined);
    redemptions.setData(undefined);
    catalog.setData(undefined);
    rewardsCatalog.reload();
    rewardRules.reload();
    setBootRevision(revision => revision + 1);
    change({ name: 'explore' });
  }
  async function signedIn(next: Session, back: Route) {
    try {
      await tokenStorage.setItem(getSessionKey(), next.token);
      setStorageNotice('');
    } catch {
      setStorageNotice(
        'Perangkat ini tidak dapat menyimpan sesi. Anda dapat melanjutkan hingga Arci ditutup.',
      );
    }
    setRestoreError('');
    setSession(next);
    change(back.name === 'auth' ? { name: 'explore' } : back);
  }
  async function signOut() {
    await api('/logout', { method: 'POST', token });
    await tokenStorage.removeItem(getSessionKey()).catch(() => undefined);
    setSession(undefined);
    setStorageNotice('');
    activity.setData(undefined);
    redemptions.setData(undefined);
    catalog.reload();
    change({ name: 'explore' });
  }
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }
    const back: Route | undefined =
      route.name === 'auth' || route.name === 'server'
        ? safeBack(route.back, Boolean(session))
        : route.name === 'guide'
        ? { name: route.back }
        : route.name === 'survey'
        ? { name: 'explore' as const }
        : route.name === 'create' || route.name === 'results'
        ? { name: 'studio' as const }
        : route.name === 'apply' || route.name === 'review'
        ? { name: 'profile' }
        : route.name !== 'explore'
        ? { name: 'explore' }
        : undefined;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!back) {
          return false;
        }
        setRoute(back);
        scrollToTop();
        return true;
      },
    );
    return () => subscription.remove();
  }, [route, scrollToTop, session]);

  if (showSplash || restoring) {
    return <SplashScreen />;
  }

  const entries = session ? activity.data ?? [] : [];
  const redemptionItems = session ? redemptions.data ?? [] : [];
  const { available } = calculateBalance(entries, redemptionItems);
  let content;
  if (session && needsProfile && route.name !== 'server') {
    content = (
      <Onboarding
        key={session.account.id}
        account={session.account}
        token={session.token}
        onComplete={account => {
          updateAccount(account);
          scrollToTop();
        }}
        onLogout={signOut}
      />
    );
  } else {
    switch (route.name) {
      case 'explore':
        content = (
          <Discover
            surveys={catalog.data ?? []}
            activity={entries}
            balance={available}
            signedIn={Boolean(session)}
            compact={compact}
            wide={wide}
            loading={catalog.loading && !catalog.data}
            error={catalog.error}
            onRetry={catalog.reload}
            onServerSettings={
              canConfigureServer ? openServerSettings : undefined
            }
            onOpen={survey => change({ name: 'survey', survey })}
            onRewards={() => navigate('rewards')}
            onStudio={requestStudio}
            onListLayout={event => {
              surveyListY.current = event.nativeEvent.layout.y;
            }}
            onGuide={() => change({ name: 'guide', back: 'explore' })}
            onBrowse={() =>
              scroll.current?.scrollTo({
                y: surveyListY.current + (compact ? 106 : 123),
                animated: true,
              })
            }
          />
        );
        break;
      case 'guide':
        content = <UserGuide onBack={() => navigate(route.back)} />;
        break;
      case 'auth':
        content = (
          <Auth
            key={route.mode}
            initialMode={route.mode}
            onSuccess={next => signedIn(next, route.back)}
            onBack={() => change(safeBack(route.back, Boolean(session)))}
          />
        );
        break;
      case 'server':
        content = (
          <ServerSettings
            onBack={() => change(route.back)}
            onConnect={switchServer}
          />
        );
        break;
      case 'survey':
        content = (
          <Participate
            key={route.survey.id}
            survey={route.survey}
            token={token}
            account={session?.account}
            existing={entries.find(item => item.surveyId === route.survey.id)}
            onBack={() => navigate('explore')}
            onRewards={() => navigate('rewards')}
            onSignIn={() => signIn(route)}
            onAdvance={scrollToTop}
            onComplete={item => {
              activity.setData(current => [
                item,
                ...(current ?? []).filter(entry => entry.id !== item.id),
              ]);
              activity.reload();
            }}
          />
        );
        break;
      case 'rewards':
        content = (
          <RewardsPage
            signedIn={Boolean(session)}
            token={token}
            rewards={rewardsCatalog.data ?? []}
            rules={rewardRules.data ?? []}
            entries={entries}
            redemptions={redemptionItems}
            loading={
              rewardsCatalog.loading ||
              rewardRules.loading ||
              (Boolean(session) && (activity.loading || redemptions.loading))
            }
            error={
              rewardsCatalog.error ||
              rewardRules.error ||
              (session ? activity.error || redemptions.error : '')
            }
            onRetry={() => {
              rewardsCatalog.reload();
              rewardRules.reload();
              if (session) {
                activity.reload();
                redemptions.reload();
              }
            }}
            onExplore={() => navigate('explore')}
            onSignIn={() => signIn(route)}
            onRedeemed={result => {
              redemptions.setData(current => [
                result.redemption,
                ...(current ?? []),
              ]);
              rewardsCatalog.setData(current =>
                (current ?? []).map(item =>
                  item.id === result.reward.id ? result.reward : item,
                ),
              );
              rewardsCatalog.reload();
              redemptions.reload();
              activity.reload();
            }}
          />
        );
        break;
      case 'activity':
        content = (
          <ActivityPage
            rewards={false}
            signedIn={Boolean(session)}
            entries={entries}
            loading={activity.loading}
            error={activity.error}
            onRetry={activity.reload}
            onExplore={() => navigate('explore')}
            onSignIn={() => signIn(route)}
          />
        );
        break;
      case 'apply':
        content = session && (
          <Surveyor
            account={session.account}
            token={session.token}
            onBack={() => navigate('profile')}
            onStudio={openReviewedStudio}
          />
        );
        break;
      case 'review':
        content = session && (
          <ReviewApplications
            account={session.account}
            token={session.token}
            onBack={() => navigate('profile')}
          />
        );
        break;
      case 'studio':
        content = session && (
          <Studio
            token={session.token}
            account={session.account}
            onNew={() => change({ name: 'create' })}
            onView={id => change({ name: 'results', id })}
          />
        );
        break;
      case 'create':
        content = token && (
          <CreateSurvey
            token={token}
            onBack={() => navigate('studio')}
            onPublished={survey => change({ name: 'results', id: survey.id })}
          />
        );
        break;
      case 'results':
        content = token && (
          <Results
            id={route.id}
            token={token}
            onBack={() => navigate('studio')}
          />
        );
        break;
      case 'profile':
        content = session && (
          <Profile
            key={session.account.id}
            account={session.account}
            token={session.token}
            onUpdate={updateAccount}
            onSurveyor={requestStudio}
            onGuide={() => change({ name: 'guide', back: 'profile' })}
            onReview={() => change({ name: 'review' })}
            onLogout={signOut}
          />
        );
        break;
    }
  }
  const tabs = surveyor ? [...respondentTabs, ...surveyorTabs] : respondentTabs;
  const selected =
    route.name === 'survey'
      ? 'explore'
      : route.name === 'results' || route.name === 'create'
      ? 'studio'
      : route.name === 'apply' || route.name === 'review'
      ? 'profile'
      : route.name;
  const bottomNav =
    compact &&
    route.name !== 'auth' &&
    route.name !== 'server' &&
    !needsProfile;
  const scrollPadding = bottomNav ? 22 : 25 + insets.bottom;
  const initials = session?.account.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <KeyboardAvoidingView
      style={styles.app}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View
          style={[
            styles.headerInner,
            compact && styles.compactHeader,
            {
              paddingLeft: Math.max(insets.left, compact ? 16 : 25),
              paddingRight: Math.max(insets.right, compact ? 16 : 25),
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Beranda Arci"
            onPress={() => {
              if (!needsProfile) {
                navigate('explore');
              }
            }}
            style={styles.brand}
          >
            <Image
              source={mainLogo}
              accessible={false}
              resizeMode="contain"
              style={styles.headerLogo}
            />
          </Pressable>
          {!compact && !needsProfile && (
            <View accessibilityRole="tablist" style={styles.desktopNav}>
              {tabs.map(({ name, label, icon: Icon }) => (
                <Pressable
                  key={name}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: selected === name }}
                  onPress={() => navigate(name)}
                  style={({ pressed }) => [
                    styles.topTab,
                    selected === name && styles.topActive,
                    pressed && { opacity: 0.73 },
                  ]}
                >
                  <Icon
                    size={17}
                    color={selected === name ? colors.brand : colors.faint}
                    strokeWidth={2}
                  />
                  <Copy
                    kind="label"
                    style={
                      selected === name ? styles.tabSelected : styles.tabLabel
                    }
                  >
                    {label}
                  </Copy>
                </Pressable>
              ))}
            </View>
          )}
          <View style={styles.headerEnd}>
            {compact && !session && route.name === 'explore' && (
              <Button
                label="Buat survei"
                tone="plain"
                style={styles.signIn}
                onPress={requestStudio}
              />
            )}
            {!needsProfile &&
              (session ? (
                <Pressable
                  accessibilityLabel="Buka profil"
                  accessibilityRole="button"
                  onPress={() => navigate('profile')}
                  style={styles.avatar}
                >
                  <Copy kind="label" style={styles.tabSelected}>
                    {initials}
                  </Copy>
                </Pressable>
              ) : (
                route.name !== 'auth' &&
                route.name !== 'server' && (
                  <Button
                    label="Masuk"
                    icon={width < 360 ? undefined : UserRound}
                    tone="secondary"
                    style={styles.signIn}
                    onPress={() => signIn(route)}
                  />
                )
              ))}
          </View>
        </View>
      </View>
      <ScrollView
        ref={scroll}
        style={[styles.scroll, route.name === 'guide' && styles.guide]}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: scrollPadding },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.body,
            compact && styles.compactBody,
            {
              paddingLeft: Math.max(insets.left, compact ? 16 : 25),
              paddingRight: Math.max(insets.right, compact ? 16 : 25),
            },
          ]}
        >
          {Boolean(restoreError) && (
            <View style={styles.notice}>
              <ErrorBox message={restoreError} />
              <Button
                label="Coba sesi lagi"
                tone="secondary"
                onPress={() => setBootRevision(revision => revision + 1)}
              />
              {canConfigureServer && route.name !== 'server' && (
                <Button
                  label="Pengaturan server"
                  icon={Server}
                  tone="plain"
                  onPress={openServerSettings}
                />
              )}
            </View>
          )}
          <ErrorBox message={storageNotice} />
          {content}
          {canConfigureServer &&
            (route.name === 'auth' ||
              route.name === 'profile' ||
              (needsProfile && route.name !== 'server')) && (
              <Button
                label="Pengaturan server"
                icon={Server}
                tone="plain"
                style={styles.serverLink}
                onPress={openServerSettings}
              />
            )}
        </View>
      </ScrollView>
      {bottomNav && (
        <View
          accessibilityRole="tablist"
          style={[
            styles.bottomNav,
            { paddingBottom: Math.max(insets.bottom, 7) },
          ]}
        >
          {[...tabs, profileTab].map(({ name, label, icon: Icon }) => (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: selected === name }}
              onPress={() => navigate(name)}
              style={styles.bottomTab}
            >
              <View
                style={[
                  styles.iconHolder,
                  selected === name && styles.topActive,
                ]}
              >
                <Icon
                  size={21}
                  color={selected === name ? colors.brand : colors.faint}
                  strokeWidth={2}
                />
              </View>
              <Copy
                kind="label"
                style={[
                  styles.mobileLabel,
                  selected === name ? styles.tabSelected : styles.tabLabel,
                ]}
              >
                {label}
              </Copy>
            </Pressable>
          ))}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.page },
  header: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderColor: colors.line,
    zIndex: 2,
  },
  headerInner: {
    width: '100%',
    maxWidth: 1222,
    alignSelf: 'center',
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  compactHeader: { minHeight: 62 },
  splash: {
    flex: 1,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  splashLogo: { width: 440, height: 440 },
  splashTrack: {
    position: 'absolute',
    top: '50%',
    marginTop: 72,
    width: 180,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: colors.line,
  },
  splashBar: {
    width: 60,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.ink,
  },
  brand: {
    width: 54,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  headerLogo: { width: 76, height: 76 },
  desktopNav: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  topTab: {
    minHeight: 40,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    borderRadius: 11,
    paddingHorizontal: 11,
  },
  topActive: { backgroundColor: colors.soft },
  tabSelected: { color: colors.brandDark, fontWeight: '800' },
  tabLabel: { color: colors.muted },
  headerEnd: {
    minWidth: 91,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 2,
  },
  signIn: { minHeight: 38, borderRadius: 10, paddingHorizontal: 10 },
  avatar: {
    width: 39,
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.soft,
  },
  guide: { backgroundColor: colors.white },
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: { flexGrow: 1 },
  body: { width: '100%', maxWidth: 1222, alignSelf: 'center', paddingTop: 31 },
  compactBody: { paddingTop: 22 },
  bottomNav: {
    backgroundColor: colors.white,
    flexDirection: 'row',
    borderTopWidth: 1,
    borderColor: colors.line,
    paddingTop: 5,
    paddingHorizontal: 10,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    minHeight: 47,
  },
  iconHolder: {
    borderRadius: 11,
    width: 44,
    height: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileLabel: { fontSize: 11, lineHeight: 15 },
  serverLink: { alignSelf: 'center', marginTop: 8 },
  notice: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
});
