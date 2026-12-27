import React, { useState, useMemo } from "react";

type DeliveryType = "pindah_kos" | "material" | "barang_toko";
type LaborType = "sendiri" | "bantuan_sopir" | "buruh_1" | "buruh_2";

interface AngkutinAjaCalculatorProps {
  /** Nomor WhatsApp tujuan tanpa +, contoh: "6282341219655" */
  whatsappNumber?: string;
  /**
- Opsional: fungsi upload ke Supabase Storage.
- Menerima file hasil kompresi, mengembalikan URL publik foto.
   */
  onUploadPhoto?: (compressedFile: File) => Promise<string>;
}

const DELIVERY_OPTIONS: {
  id: DeliveryType;
  label: string;
  desc: string;
  baseRate: number;
}[] = [
  {
    id: "pindah_kos",
    label: "Pindah Kos / Rumah",
    desc: "Perabotan, kasur, lemari, kardus",
    baseRate: 100000,
  },
  {
    id: "material",
    label: "Angkut Material",
    desc: "Pasir, bata, semen, besi, kayu",
    baseRate: 120000,
  },
  {
    id: "barang_toko",
    label: "Barang Toko / Besar",
    desc: "Kulkas, motor, mesin, stok usaha",
    baseRate: 90000,
  },
];

const LABOR_OPTIONS: {
  id: LaborType;
  label: string;
  fee: number;
}[] = [
  { id: "sendiri", label: "Tenaga Sendiri (Sopir bantu tata di bak)", fee: 0 },
  { id: "bantuan_sopir", label: "Bantuan Sopir Angkut (1 orang)", fee: 40000 },
  { id: "buruh_1", label: "Plus 1 Buruh Angkut", fee: 75000 },
  { id: "buruh_2", label: "Plus 2 Buruh Angkut", fee: 150000 },
];

const ZONE_SURCHARGE: Record<string, number> = {
  "Dalam Kota / Sleman Dekat": 0,
  "Lintas Kota - Sleman / Bantul": 30000,
  "Pinggiran / Gunungkidul / Kulon Progo": 75000,
};

function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

/** Kompres gambar di sisi browser sebelum di-upload */
async function compressImage(
  file: File,
  maxWidth = 1024,
  quality = 0.75
): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas tidak didukung."));

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error("Gagal mengompres gambar."));
            const compressed = new File(
              [blob],
              file.name.replace(/\.\w+$/, ".jpg"),
              { type: "image/jpeg" }
            );
            resolve(compressed);
          },
          "image/jpeg",
          quality
        );
      };
    };
  });
}

export function buildAngkutinAjaPhotoName(originalName = "foto.jpg"): string {
  const safeBase = originalName.replace(/\.\w+$/, "").replace(/[^a-zA-Z0-9_-]/g, "");
  return `angkutiniaja-${safeBase || "muatan"}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.jpg`;
}

function AngkutinAjaCalculator({
  whatsappNumber = "6282341219655",
  onUploadPhoto,
}: AngkutinAjaCalculatorProps) {
  const [name, setName] = useState("");
  const [schedule, setSchedule] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [zone, setZone] = useState<string>(Object.keys(ZONE_SURCHARGE)[0]);
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("pindah_kos");
  const [laborType, setLaborType] = useState<LaborType>("sendiri");
  const [notes, setNotes] = useState("");

  // State foto & kompresi
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoInfo, setPhotoInfo] = useState<string>("");
  const [compressedFile, setCompressedFile] = useState<File | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedDelivery = useMemo(
    () => DELIVERY_OPTIONS.find((d) => d.id === deliveryType)!,
    [deliveryType]
  );

  const selectedLabor = useMemo(
    () => LABOR_OPTIONS.find((l) => l.id === laborType)!,
    [laborType]
  );

  const zoneFee = ZONE_SURCHARGE[zone] ?? 0;
  const routeEstimate = selectedDelivery.baseRate + zoneFee;
  const totalEstimate = routeEstimate + selectedLabor.fee;
  const mapsDirUrl = useMemo(() => {
  if (!origin.trim() || !destination.trim()) return "";
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.trim()}, Yogyakarta`,
    destination: `${destination.trim()}, Yogyakarta`,
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}, [origin, destination]);
  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingPhoto(true);
    try {
      const originalKB = Math.round(file.size / 1024);
      const compressed = await compressImage(file, 1024, 0.75);
      const compressedKB = Math.round(compressed.size / 1024);

      setCompressedFile(compressed);
      setPhotoPreview(URL.createObjectURL(compressed));
      setPhotoInfo(`Terkompres: ${originalKB} KB → ${compressedKB} KB`);
    } catch (err) {
      console.error(err);
      setPhotoInfo("Gagal memproses foto, silakan coba file lain.");
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSendWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      let uploadedPhotoUrl = "Belum dilampirkan";
      if (compressedFile && onUploadPhoto) {
        uploadedPhotoUrl = await onUploadPhoto(compressedFile);
      } else if (compressedFile) {
        uploadedPhotoUrl = "(Foto terlampir — siap dikirim manual di chat)";
      }

      const message = [
        "Halo *Angkutin Aja*, saya mau cek jadwal & estimasi sewa Pick Up:",
        "",
        `• Nama: ${name || "-"}`,
        `• Jadwal: ${schedule || "-"}`,
        `• Jenis Pengantaran: ${selectedDelivery.label}`,
        `• Zona Rute: ${zone}`,
        `• Rute: ${origin || "-"} → ${destination || "-"}`,
        ...(mapsDirUrl ? [`• Link Maps: ${mapsDirUrl}`] : []),
        `• Tenaga Angkut: ${selectedLabor.label}`,
        `• Link Foto Barang: ${uploadedPhotoUrl}`,
        `• Catatan Akses: ${notes || "-"}`,
        "",
        `*Estimasi Awal Web (1 Rit): ${formatRupiah(totalEstimate)}*`,
        "Mohon info ketersediaan unit dan konfirmasinya.",
      ].join("\n");

      const waUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        message
      )}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
          Angkutin Aja • Sewa Pick Up Jogja
        </span>
        <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
          Kalkulator Estimasi 1 Rit
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Isi data singkat &amp; lampirkan foto barang agar estimasi lebih akurat.
        </p>
      </div>

      <form onSubmit={handleSendWhatsApp} className="space-y-5">
        {/* 1. Jenis Pengantaran */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-800">
            Jenis Pengantaran
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {DELIVERY_OPTIONS.map((opt) => {
              const active = deliveryType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDeliveryType(opt.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300"
                  }`}
                >
                  <div className="text-sm font-semibold">{opt.label}</div>
                  <div
                    className={`mt-1 text-xs ${
                      active ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Rute & Zona */}
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              Estimasi Area / Zona
            </label>
            <select
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
            >
              {Object.keys(ZONE_SURCHARGE).map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
          {mapsDirUrl && (
  <a
    href={mapsDirUrl}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
  >
    Cek rute &amp; jarak aktual di Google Maps →
  </a>
)}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Lokasi Jemput
              </label>
              <input
                type="text"
                required
                placeholder="Cth: Condongcatur, Sleman"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Lokasi Tujuan
              </label>
              <input
                type="text"
                required
                placeholder="Cth: Kasihan, Bantul"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 3. Tenaga Angkut */}
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-800">
            Pilihan Tenaga Angkut
          </label>
          <select
            value={laborType}
            onChange={(e) => setLaborType(e.target.value as LaborType)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
          >
            {LABOR_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} ({opt.fee === 0 ? "Rp 0" : `+${formatRupiah(opt.fee)}`})
              </option>
            ))}
          </select>
        </div>

        {/* 4. Upload Foto Barang (Kompres Otomatis) */}
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-800">
            Foto Barang (Opsional)
          </label>
          <p className="mb-2 text-xs text-slate-500">
            Otomatis dikompres di HP agar ringan &amp; cepat dicek apakah muat 1 rit.
          </p>
          <input
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
          />
          {isProcessingPhoto && (
            <p className="mt-2 text-xs text-slate-500">Mengompres foto...</p>
          )}
          {photoInfo && !isProcessingPhoto && (
            <p className="mt-2 text-xs font-medium text-emerald-700">
              {photoInfo}
            </p>
          )}
          {photoPreview && (
            <img
              src={photoPreview}
              alt="Preview barang"
              className="mt-2 max-h-40 rounded-xl border border-slate-200 object-cover"
            />
          )}
        </div>

        {/* 5. Identitas & Jadwal */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Nama Anda
            </label>
            <input
              type="text"
              required
              placeholder="Cth: Budi"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Rencana Tanggal &amp; Jam
            </label>
            <input
              type="text"
              required
              placeholder="Cth: Besok, 09.00 WIB"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Catatan Akses / Muatan
          </label>
          <textarea
            rows={2}
            placeholder="Cth: Kos lantai 2, gang sempit/portal, perkiraan 8 kardus + kasur"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        {/* 6. Ringkasan Estimasi 1 Rit */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex justify-between text-sm text-slate-600">
            <span>Estimasi Ongkos Jalan (1 Rit)</span>
            <span>{formatRupiah(routeEstimate)}</span>
          </div>
          <div className="mt-1 flex justify-between text-sm text-slate-600">
            <span>Tenaga Angkut</span>
            <span>{formatRupiah(selectedLabor.fee)}</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="text-sm font-semibold text-slate-900">
              Estimasi Awal (1 Rit)
            </span>
            <span className="text-lg font-bold text-slate-900">
              {formatRupiah(totalEstimate)}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            <strong>Catatan:</strong> Harga di atas adalah estimasi untuk{" "}
            <strong>1 kali jalan (1 rit)</strong>. Jika di lokasi muatan
            melebihi kapasitas bak (perlu bolak-balik/rit ke-2) atau akses angkut
            butuh penyesuaian, akan didiskusikan dulu sebelum barang dimuat.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isProcessingPhoto}
          className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
        >
          {isSubmitting ? "Menyiapkan pesan..." : "Kirim & Cek Jadwal via WhatsApp"}
        </button>
      </form>
    </div>
  );
}

export default function App() {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8">
      <AngkutinAjaCalculator whatsappNumber="6282341219655" />
    </main>
  );
}
