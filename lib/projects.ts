export type ProjectCategory = "data" | "ux" | "web";

export type Project = {
  /** Juga menentukan gambar planetnya (`components/planet.tsx`) dan wujud 3D-nya (`lib/planet.ts`, `lib/planet-shader.ts`). */
  id: "tsunami" | "grafika" | "digitask" | "fathanaya";
  category: ProjectCategory;
  title: string;
  role: string;
  summary: string;
  intro: string;
  contributions: string[];
  focus: string;
};

export type ProjectFilter = "all" | ProjectCategory;

export const PROJECT_FILTERS: { value: ProjectFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "data", label: "Data" },
  { value: "ux", label: "UI/UX" },
  { value: "web", label: "Web" },
];

export const PROJECTS: Project[] = [
  {
    id: "tsunami",
    category: "data",
    title: "Prediksi Potensi Tsunami",
    role: "Pemodelan data dan koordinasi proyek",
    summary:
      "Eksplorasi karakteristik gempa untuk mendukung klasifikasi potensi tsunami.",
    intro:
      "Proyek pemodelan data untuk mengeksplorasi hubungan karakteristik gempa dengan klasifikasi potensi tsunami.",
    contributions: [
      "Mengoordinasikan perencanaan proyek, pemilihan dataset, struktur laporan, dan kerangka CRISP-DM.",
      "Mendukung persiapan data serta pemodelan klasifikasi dan perbandingan model.",
      "Meninjau metrik klasifikasi dan interpretasi confusion matrix, lalu ikut menyusun kesimpulan dan rekomendasi.",
    ],
    focus:
      "Perencanaan, persiapan data, pemodelan, evaluasi, dan interpretasi hasil.",
  },
  {
    id: "grafika",
    category: "ux",
    title: "Grafika Career Center",
    role: "Systems analyst dan UI/UX designer",
    summary:
      "Portal dan dashboard untuk memantau aktivitas serta progres magang siswa SMK Grafika.",
    intro:
      "Rancangan portal magang untuk SMK Grafika, dengan antarmuka yang mendukung pemantauan aktivitas dan progres siswa.",
    contributions: [
      "Menyusun wireframe, layout UI/UX, dan antarmuka dashboard website.",
      "Merancang dashboard monitoring untuk aktivitas serta progres magang siswa.",
      "Menyiapkan Entity Relationship Diagram dan Use Case Diagram untuk mendefinisikan kebutuhan serta alur sistem.",
    ],
    focus:
      "Menerjemahkan kebutuhan monitoring magang ke alur pengguna, struktur data, dan rancangan antarmuka.",
  },
  {
    id: "digitask",
    category: "ux",
    title: "DIGITASK",
    role: "Project manager dan UI/UX designer",
    summary:
      "Marketplace jasa digital: perjalanan pelanggan dan freelancer, dari menemukan jasa hingga melacak pesanan.",
    intro:
      "Konsep aplikasi marketplace jasa digital yang mempertemukan pelanggan dan freelancer.",
    contributions: [
      "Menyusun perencanaan proyek, strategi pemasaran, dan desain UI/UX menggunakan Figma.",
      "Merancang perjalanan Customer dan Freelancer, dari penemuan jasa hingga pelacakan pesanan.",
      "Merancang komunikasi dan transaksi dalam aplikasi untuk mengurangi ketergantungan pada aplikasi pihak ketiga.",
    ],
    focus:
      "Alur untuk dua jenis pengguna, dengan arah visual Liquid Glass yang terinspirasi iOS.",
  },
  {
    id: "fathanaya",
    category: "web",
    title: "Fathanaya Store",
    role: "Front-end developer",
    summary:
      "Toko daring busana Muslim dengan navigasi intuitif dan pengalaman belanja yang konsisten.",
    intro:
      "Website e-commerce busana Muslim dengan fokus pada pengalaman belanja yang mudah diikuti.",
    contributions: [
      "Mengembangkan antarmuka front-end yang responsif.",
      "Memprioritaskan navigasi intuitif dan konsistensi pengalaman belanja.",
    ],
    focus:
      "Konsistensi antarmuka dan adaptasi layout pada berbagai ukuran layar.",
  },
];
