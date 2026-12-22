# Arci

Arci adalah aplikasi survei dan jajak pendapat bertema terang untuk iOS, Android, serta peramban ponsel dan komputer. Antarmuka React Native terhubung ke API Bun yang menggunakan data dummy di memori.

## Menjalankan aplikasi secara lokal

Pasang Bun dan Node.js 22.11 atau lebih baru. Node.js diperlukan untuk proses build React Native.

```sh
bun install --frozen-lockfile
bun run start
```

Buka [localhost:3000](http://localhost:3000). Setiap kali dimulai, server memuat akun, survei, jawaban, poin, dan pengajuan contoh. Mode ini bekerja tanpa basis data atau layanan email. Perubahan selama pengujian hanya ada di memori dan hilang saat server dimulai ulang.

## Menjalankan aplikasi di simulator atau emulator

Biarkan server Bun berjalan. Jalankan Metro dan proses build di terminal terpisah.

```sh
bun run metro
```

```sh
# iOS dengan Xcode dan simulator yang sudah terpasang
bunx react-native spm update --yes
bun run ios

# Android dengan Android Studio dan emulator yang sedang berjalan
bun run android
```

Pilih perintah yang sesuai dengan platform Anda. Gunakan `bun run api` jika hanya ingin menjalankan API. Build pengembangan menggunakan nama host Metro dan port 3000 untuk mengakses API. Pastikan perangkat dan komputer berada di jaringan yang sama. Jika perangkat Android terhubung lewat USB dan Metro menggunakan localhost, jalankan `adb reverse tcp:3000 tcp:3000`. Untuk mengemas build iOS yang terhubung ke server yang sudah dihosting, atur alamat HTTPS API di `app/platform.ts`.

## Memasang APK Android

```sh
bun run android:apk
```

APK dibuat di `android/app/build/outputs/apk/standalone/app-standalone.apk`. Build ini menggunakan kunci pengujian dan sudah menyertakan kode serta aset aplikasi. Pasang lewat penginstal paket Android atau gunakan `adb install -r android/app/build/outputs/apk/standalone/app-standalone.apk`.

Biarkan `bun run start` berjalan agar aplikasi dapat memuat data. Emulator Android menggunakan `http://10.0.2.2:3000` secara bawaan. Di ponsel, gunakan jaringan Wi-Fi yang sama dengan komputer. Ketuk **Masuk → Pengaturan server**, lalu masukkan `http://<alamat-ip-lokal-komputer>:3000`. Jika ponsel terhubung lewat USB, jalankan `adb reverse tcp:3000 tcp:3000` dan gunakan `http://localhost:3000`. Untuk API yang sudah dihosting, gunakan alamat HTTPS-nya.

## Masuk, OTP, dan akses pembuat survei

- Pendaftaran dan masuk dengan kata sandi dimulai dengan verifikasi OTP email enam digit. Masuk Google juga meminta OTP melalui email setelah identitas Google diverifikasi.
- Setelah OTP, lengkapi nomor ponsel dan jenis kelamin, lalu setujui [Kebijakan Privasi](http://localhost:3000/privacy) dan [Syarat dan Ketentuan](http://localhost:3000/terms) untuk melanjutkan.
- Setiap akun dapat menjadi responden dan mendapatkan poin satu kali per survei. Di **Profil → Ajukan akses pembuat survei**, pilih individu atau perusahaan. Individu mengisi tautan profil profesional. Perusahaan mengisi nama resmi, nomor registrasi usaha, dan situs resmi. Peninjau menyetujui atau menolak pengajuan secara manual.
- Pengajuan yang disetujui membuka Studio Survei. Akses pembuat survei yang sudah ada tetap tersedia setelah pemilik akun menyelesaikan OTP dan profilnya. Pembuat survei juga dapat menjawab survei pengguna lain.

### Konfigurasi Google dan pengiriman email opsional

Mode dummy aktif secara bawaan. Untuk mencoba autentikasi sungguhan, salin `.env.example` ke `.env` dan set `ARCI_DEMO=0`. Data akun dan survei tetap berada di memori, sehingga mode ini cocok untuk pengujian. Siapkan akun OAuth tipe Web application dari Google Cloud Console, lalu isi `ARCI_GOOGLE_CLIENT_ID`, `ARCI_GOOGLE_CLIENT_SECRET` dan `ARCI_GOOGLE_REDIRECT_URI`. Daftarkan URI callback yang sama persis di Google Cloud Console. Untuk server yang dihosting, gunakan alamat HTTPS seperti `https://arci.example.com/api/auth/google/callback`. Arci membuka halaman masuk Google melalui browser. [Panduan Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)

Isi `ARCI_SMTP_URL` dan `ARCI_OTP_FROM` untuk mengirim OTP melalui email. Contoh format URL adalah `smtps://nama-pengguna:kata-sandi@smtp.example.com:465`. Atur `ARCI_OTP_SECRET` dengan nilai acak jika diperlukan untuk pengujian. Kode dan sesi hanya berlaku selama proses API yang menerbitkannya berjalan. Isi `ARCI_REVIEWER_EMAILS` dengan email peninjau yang dipisahkan koma. Peninjau masuk melalui OTP dan dapat membuka antrean pengajuan dari Profil.

### Data dummy

Demo tersedia langsung melalui `bun run start` di [localhost:3000](http://localhost:3000). `bun run demo` menjalankan demo yang sama di [localhost:3001](http://localhost:3001). Kedua proses memiliki data dummy masing-masing. Untuk emulator Android, gunakan `http://10.0.2.2:3000` atau `http://10.0.2.2:3001`. Di ponsel pada jaringan yang sama, gunakan alamat IP lokal komputer dengan port server yang dipilih.

Gunakan OTP `123123` untuk semua akun demo. Akun di bawah ini memakai kata sandi `ContohArci2468`, kecuali `demo@arci.institute` yang memakai `demo1234`. Anda juga bisa mendaftar dengan alamat email fiktif lain. Mode demo tidak mengirim email.

| Email                    | Peran dan data contoh                              |
| ------------------------ | -------------------------------------------------- |
| `demo@arci.institute`    | Responden demo (kata sandi `demo1234`)             |
| `responden@arci.test`    | Responden dengan riwayat 125 poin                  |
| `individu@arci.test`     | Pembuat survei individu yang sudah disetujui       |
| `perusahaan@arci.test`   | Pembuat survei perusahaan dengan survei contoh     |
| `pemohon@arci.test`      | Responden dengan pengajuan yang menunggu keputusan |
| `peninjau@arci.test`     | Peninjau pengajuan                                 |

Tombol **Coba alur Google demo** menyimulasikan hasil masuk Google untuk akun `google@arci.test`. Gunakan OTP `123123`, lalu lengkapi profil dan persetujuan saat pertama masuk.

## Pemeriksaan dan pengujian

```sh
bun run typecheck
bun run lint
bun run test --runInBand
bun run test:api
```
