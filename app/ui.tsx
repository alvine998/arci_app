import type { ComponentProps, ReactNode } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Coins,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import {
  ActivityIndicator,
  Modal as NativeModal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';

export const colors = {
  ink: '#000000',
  muted: '#505050',
  faint: '#707070',
  brand: '#000000',
  brandDark: '#000000',
  soft: '#f3f3f3',
  white: '#ffffff',
  page: '#ffffff',
  line: '#dedede',
  danger: '#ae2942',
  green: '#146a4d',
};

const fonts = {
  body: Platform.OS === 'web' ? 'DM Sans Variable' : undefined,
  heading: Platform.OS === 'web' ? 'Plus Jakarta Sans Variable' : undefined,
};

const styles = StyleSheet.create({
  title: {
    color: colors.ink,
    fontFamily: fonts.heading,
    fontSize: 36,
    lineHeight: 45,
    letterSpacing: -1.25,
    fontWeight: '800',
  },
  section: {
    color: colors.ink,
    fontFamily: fonts.heading,
    fontSize: 23,
    lineHeight: 31,
    letterSpacing: -0.55,
    fontWeight: '800',
  },
  heading: {
    color: colors.ink,
    fontFamily: fonts.heading,
    fontSize: 17,
    lineHeight: 25,
    letterSpacing: -0.25,
    fontWeight: '800',
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 23,
  },
  small: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  label: {
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
  },
  button: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  primary: { backgroundColor: colors.brand },
  secondary: { borderColor: colors.line, backgroundColor: colors.white },
  soft: { backgroundColor: colors.soft },
  plain: { paddingHorizontal: 8 },
  buttonText: { fontSize: 14, fontWeight: '800' },
  panel: {
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reward: {
    alignSelf: 'flex-start',
    backgroundColor: colors.soft,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  field: { gap: 6 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#bbbbbb',
    borderRadius: 11,
    backgroundColor: colors.white,
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  error: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#fff0f2',
    alignItems: 'flex-start',
  },
  check: {
    width: 21,
    height: 21,
    borderWidth: 1,
    borderColor: '#888888',
    backgroundColor: colors.white,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { borderColor: colors.brand, backgroundColor: colors.brand },
  choice: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  choiceOn: { borderColor: colors.ink, backgroundColor: colors.soft },
  back: { alignSelf: 'flex-start', marginLeft: -8 },
  center: { textAlign: 'center' },
  emptyDetail: { maxWidth: 460 },
  errorText: { color: colors.danger, flex: 1 },
  multiline: { minHeight: 96 },
  radio: { borderRadius: 20 },
  flex: { flex: 1 },
  rewardLabel: { color: colors.ink, fontWeight: '800', fontSize: 12 },
  empty: { padding: 28, alignItems: 'center', gap: 10 },
  modalContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '80%',
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { gap: 12 },
});

export function Copy({
  kind = 'body',
  style,
  ...props
}: TextProps & {
  kind?: 'title' | 'section' | 'heading' | 'body' | 'small' | 'label';
}) {
  return <Text style={[styles[kind], style]} {...props} />;
}

export function Button({
  label,
  onPress,
  icon: Icon,
  trailing: Trailing,
  tone = 'primary',
  color = tone === 'primary' ? colors.white : colors.brandDark,
  busy,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  trailing?: LucideIcon;
  color?: string;
  tone?: 'primary' | 'secondary' | 'soft' | 'plain';
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{
        disabled: Boolean(disabled || busy),
        busy: Boolean(busy),
      }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[tone],
        style,
        (pressed || disabled || busy) && { opacity: disabled ? 0.55 : 0.78 },
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        Icon && <Icon size={17} color={color} strokeWidth={2.2} />
      )}
      <Copy kind="label" style={[styles.buttonText, { color }]}>
        {label}
      </Copy>
      {Trailing && <Trailing size={16} color={color} strokeWidth={2.2} />}
    </Pressable>
  );
}

export function Tile({
  icon: Icon,
  background = colors.soft,
  color = colors.brand,
  size = 21,
}: {
  icon: LucideIcon;
  background?: string;
  color?: string;
  size?: number;
}) {
  return (
    <View style={[styles.tile, { backgroundColor: background }]}>
      <Icon color={color} size={size} strokeWidth={2} />
    </View>
  );
}

export function Panel({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

export function Reward({ points }: { points: number }) {
  return (
    <View style={styles.reward}>
      <Coins size={14} color={colors.ink} strokeWidth={2.15} />
      <Copy kind="label" style={styles.rewardLabel}>
        {points.toLocaleString('id-ID')} poin
      </Copy>
    </View>
  );
}

export function Field({
  label,
  ...props
}: ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View style={styles.field}>
      <Copy kind="label">{label}</Copy>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.faint}
        {...props}
        style={[styles.input, props.multiline && styles.multiline, props.style]}
      />
    </View>
  );
}

export function ErrorBox({ message }: { message: string }) {
  if (!message) {
    return null;
  }
  return (
    <View accessibilityRole="alert" style={styles.error}>
      <AlertCircle size={17} color={colors.danger} />
      <Copy kind="small" style={styles.errorText}>
        {message}
      </Copy>
    </View>
  );
}

export function Choice({
  label,
  selected,
  onPress,
  checkbox,
  icon: Icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  checkbox?: boolean;
  icon?: LucideIcon;
}) {
  return (
    <Pressable
      accessibilityRole={checkbox ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.choice, selected && styles.choiceOn]}
    >
      <View
        style={[
          styles.check,
          !checkbox && styles.radio,
          selected && styles.checked,
        ]}
      >
        {selected && <Check size={14} color={colors.white} strokeWidth={2.7} />}
      </View>
      {Icon && <Icon color={colors.brand} size={17} />}
      <Copy kind="label" style={styles.flex}>
        {label}
      </Copy>
    </Pressable>
  );
}

export function Empty({
  icon,
  title,
  detail,
  children,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <Panel style={styles.empty}>
      <Tile icon={icon} />
      <Copy kind="heading" style={styles.center}>
        {title}
      </Copy>
      <Copy style={[styles.center, styles.emptyDetail]}>{detail}</Copy>
      {children}
    </Panel>
  );
}

export function Back({
  onPress,
  color,
}: {
  onPress: () => void;
  color?: string;
}) {
  return (
    <Button
      label="Kembali"
      icon={ArrowLeft}
      color={color}
      tone="plain"
      style={styles.back}
      onPress={onPress}
    />
  );
}

export function Modal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <NativeModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup dialog"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityRole="dialog"
          accessibilityLabel={title}
          style={styles.modalCard}
        >
          <View style={styles.modalHeader}>
            <Copy kind="section" style={styles.flex} accessibilityRole="header">
              {title}
            </Copy>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              onPress={onClose}
              style={styles.modalClose}
            >
              <X size={17} color={colors.ink} strokeWidth={2.2} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>{children}</ScrollView>
          <Button label="Tutup" tone="secondary" onPress={onClose} />
        </View>
      </View>
    </NativeModal>
  );
}

export function dateLabel(date: string) {
  return new Date(date).toLocaleDateString('id-ID', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
