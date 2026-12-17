import { useState } from 'react';
import {
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Gift,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Back, colors, Copy, Panel, Tile } from './ui';

const topics = [
  {
    title: 'Mengisi survei atau jajak pendapat',
    icon: ClipboardList,
    steps: [
      'Di Jelajahi, pilih kategori atau cari survei. Buka survei untuk melihat jumlah pertanyaan, perkiraan waktu, dan poin.',
      'Masuk ke akun Anda, lalu pilih “Mulai survei” atau “Mulai jajak pendapat”.',
      'Jawab setiap pertanyaan. Gunakan “Berikutnya” untuk melanjutkan atau “Sebelumnya” untuk memeriksa jawaban.',
      'Jika diminta, pilih data profil yang ingin Anda bagikan. Tekan “Kirim jawaban” atau “Kirim pilihan” untuk menyelesaikan survei.',
    ],
  },
  {
    title: 'Membuat dan mengatur akun',
    icon: UserRound,
    steps: [
      'Pilih “Masuk”, lalu “Buat akun”. Isi nama lengkap, alamat email, dan kata sandi.',
      'Masukkan kode OTP yang dikirim ke email Anda, lalu pilih “Verifikasi kode”. Lengkapi profil jika diminta.',
      'Untuk mengubah nama atau kota, buka Profil, perbarui data, lalu pilih “Simpan perubahan”.',
    ],
  },
  {
    title: 'Memilih data yang dibagikan',
    icon: ShieldCheck,
    steps: [
      'Periksa nama penerbit dan permintaan data profil di halaman survei.',
      'Sebelum mengirim jawaban, centang hanya data yang boleh dilihat penerbit bersama jawaban Anda.',
      'Anda boleh mengosongkan semua pilihan data profil. Jumlah poin tetap sama.',
    ],
  },
  {
    title: 'Melihat riwayat dan poin',
    icon: Gift,
    steps: [
      'Setelah mengirim jawaban, pilih “Lihat hadiah” untuk memeriksa saldo poin.',
      'Buka Aktivitas untuk melihat survei yang sudah selesai. Di Hadiah, lihat riwayat poin dari setiap survei.',
    ],
  },
  {
    title: 'Menerbitkan survei dan melihat hasil',
    icon: ChartNoAxesColumnIncreasing,
    steps: [
      'Jika belum memiliki akses, buka Profil dan pilih “Ajukan akses pembuat survei”. Pilih Individu atau Perusahaan, lengkapi formulir, lalu pilih “Kirim pengajuan”.',
      'Setelah disetujui, buka Studio dan pilih “Buat survei”. Isi judul, deskripsi, kategori, dan poin per jawaban.',
      'Tambahkan pertanyaan pilihan ganda atau jawaban tertulis. Periksa pertanyaan dan data profil yang diminta sebelum memilih “Terbitkan survei”.',
      'Di Studio, pilih “Lihat hasil” pada survei Anda untuk membaca ringkasan atau jawaban per responden.',
    ],
  },
];

function GuideTopic({
  topic,
  initiallyOpen,
}: {
  topic: (typeof topics)[number];
  initiallyOpen: boolean;
}) {
  const [expanded, setExpanded] = useState(initiallyOpen);
  const Chevron = expanded ? ChevronUp : ChevronDown;
  return (
    <Panel style={[styles.panel, expanded && styles.activePanel]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={topic.title}
        onPress={() => setExpanded(open => !open)}
        style={styles.row}
      >
        <Tile
          icon={topic.icon}
          background={expanded ? colors.ink : colors.soft}
          color={expanded ? colors.white : colors.ink}
        />
        <Copy kind="heading" style={styles.text}>
          {topic.title}
        </Copy>
        <Chevron size={20} color={colors.ink} />
      </Pressable>
      {expanded && (
        <View style={styles.steps}>
          {topic.steps.map((step, index) => (
            <View key={step} style={styles.step}>
              <View style={styles.number}>
                <Copy kind="label" style={styles.digit}>
                  {index + 1}
                </Copy>
              </View>
              <Copy style={styles.text}>{step}</Copy>
            </View>
          ))}
        </View>
      )}
    </Panel>
  );
}

export function UserGuide({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.page}>
      <Back color={colors.ink} onPress={onBack} />
      <Copy kind="title" style={styles.title} accessibilityRole="header">
        Panduan pengguna
      </Copy>
      <Copy style={styles.subtitle}>
        Pilih topik untuk melihat langkah-langkahnya.
      </Copy>
      {topics.map((topic, index) => (
        <GuideTopic
          key={topic.title}
          topic={topic}
          initiallyOpen={index === 0}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  title: { color: colors.ink },
  subtitle: { color: colors.muted },
  panel: { borderColor: colors.line },
  activePanel: { borderColor: colors.ink },
  text: { flex: 1, color: colors.ink },
  steps: { paddingHorizontal: 18, paddingBottom: 20, gap: 14 },
  step: { flexDirection: 'row', gap: 12 },
  number: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: { color: colors.white },
});
