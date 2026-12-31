export const TOOLKIT: { label: string; tools: string }[] = [
  {
    label: "Pemrograman dan basis data",
    tools: "SQL, PL/SQL, Python, Oracle",
  },
  {
    label: "Data dan visualisasi",
    tools: "CRISP-DM, pemodelan klasifikasi, Tableau, Power BI, Streamlit",
  },
  {
    label: "Desain dan analisis sistem",
    tools: "Figma, Canva, wireframe, user flow, ERD, use case",
  },
  {
    label: "Koordinasi sehari-hari",
    tools: "Word, Excel, Google Sheets, perencanaan proyek, dokumentasi teknis",
  },
];

export type JourneyEntry = {
  kind: "Pekerjaan" | "Organisasi" | "Sertifikat";
  title: string;
  place: string;
  description?: string;
};

/** Tahun terbaru di atas. */
export const JOURNEY: { year: string; entries: JourneyEntry[] }[] = [
  {
    year: "2026",
    entries: [
      {
        kind: "Pekerjaan",
        title: "Event Sales",
        place: "Sira Stories, freelance",
        description:
          "Menjelaskan produk film animasi digital kepada 30+ pengunjung setiap hari serta mendukung penjualan dan promosi di lokasi acara.",
      },
      {
        kind: "Organisasi",
        title: "Public Relations & Social Media Coordinator",
        place: "PEMIRA UMN",
        description:
          "Memimpin divisi PR, mengelola informasi publik dan strategi digital marketing, menyusun korespondensi resmi, serta membuat konten media sosial.",
      },
      {
        kind: "Organisasi",
        title: "Liaison Officer",
        place: "PILMAPRES",
        description:
          "Koordinasi komunikasi peserta, logistik, dan administrasi.",
      },
      {
        kind: "Organisasi",
        title: "Publication Member",
        place: "UMN TV",
        description:
          "Pembuatan dan publikasi konten serta kampanye media sosial program broadcasting.",
      },
    ],
  },
  {
    year: "2025",
    entries: [
      {
        kind: "Organisasi",
        title: "Registration Division",
        place: "DISCO, acara internal Sistem Informasi",
        description:
          "Mengelola data pendaftaran peserta menggunakan Microsoft Excel dan Google Sheets.",
      },
      {
        kind: "Sertifikat",
        title: "Introduction to Cybersecurity",
        place: "Cisco Networking Academy, September 2025",
      },
      {
        kind: "Sertifikat",
        title: "Getting Started with Cisco Packet Tracer",
        place: "Cisco Networking Academy, September 2025",
      },
    ],
  },
  {
    year: "2024",
    entries: [
      {
        kind: "Pekerjaan",
        title: "Administrative Staff",
        place: "PT. PBM Lazuardi Prima Jaya, 2024–2025",
        description:
          "Mengelola sekitar 10 dokumen operasional per bulan, termasuk surat permohonan, invoice, dan surat pernyataan, serta memperbarui data proyek pada siklus bulanan.",
      },
      {
        kind: "Organisasi",
        title: "Ketua",
        place: "Big Data Seminar",
        description:
          "Merencanakan acara, mengoordinasikan divisi, dan bekerja sama dengan pembicara eksternal.",
      },
      {
        kind: "Organisasi",
        title: "Divisi Dekorasi",
        place: "Festival Budaya Nusantara",
        description: "Merancang dan memasang dekorasi tematik.",
      },
    ],
  },
];
