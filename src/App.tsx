import React, { useState, useMemo } from "react";

type DeliveryType = "pindah_kos" | "material" | "barang_toko";
type LaborType = "sendiri" | "bantuan_sopir" | "buruh_1" | "buruh_2";

interface AngkutinAjaCalculatorProps {
  /** Nomor WhatsApp tujuan tanpa +, contoh: "6282341219655" */
  whatsappNumber?: string;
}

const DELIVERY_OPTIONS: {
  id: DeliveryType;
  label: string;
  desc: string;
  baseRate: number;
  accent: string;
}[] = [
  {
    id: "pindah_kos",
    label: "Pindah Kos / Rumah",
    desc: "Perabotan, kasur, lemari, kardus",
    baseRate: 100000,
    accent: "from-amber-500 to-orange-500",
  },
  {
    id: "material",
    label: "Angkut Material",
    desc: "Pasir, bata, semen, besi, kayu",
    baseRate: 120000,
    accent: "from-orange-500 to-red-500",
  },
  {
    id: "barang_toko",
    label: "Barang Toko / Besar",
    desc: "Kulkas, motor, mesin, stok usaha",
    baseRate: 90000,
    accent: "from-teal-500 to-emerald-600",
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

function AngkutinAjaCalculator({
  whatsappNumber = "6282341219655",
}: AngkutinAjaCalculatorProps) {
  const [name, setName] = useState("");
  const [schedule, setSchedule] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [zone, setZone] = useState<string>(Object.keys(ZONE_SURCHARGE)[0]);
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("pindah_kos");
  const [laborType, setLaborType] = useState<LaborType>("sendiri");
  const [notes, setNotes] = useState("");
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

  const handleSendWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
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
    <div className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-amber-200/80 bg-white shadow-xl shadow-amber-900/10">
      {/* Header Berwarna */}
      <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-white/20 px-3 py-1 text-xs font-bold tracking-wide backdrop-blur-sm">
            Angkutin Aja • Pick Up Jogja
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-950/25 px-2.5 py-1 text-xs font-medium">
            Estimasi Cepat
          </span>
        </div>
        <h1 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">
          Kalkulator Estimasi 1 Rit
        </h1>
        <p className="mt-1 text-sm text-amber-50">
          Isi data singkat untuk hitung perkiraan ongkos lalu lanjut konfirmasi di WhatsApp.
        </p>
      </div>

      <form onSubmit={handleSendWhatsApp} className="space-y-5 p-5 sm:p-6">
        {/* 1. Jenis Pengantaran */}
        <div>
          <label className="mb-2 block text-sm font-bold text-slate-900">
            Jenis Pengantaran
          </label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {DELIVERY_OPTIONS.map((opt) => {
              const active = deliveryType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDeliveryType(opt.id)}
                  className={`group relative overflow-hidden rounded-2xl border p-3 text-left transition ${
                    active
                      ? "border-orange-500 bg-gradient-to-br from-slate-900 via-slate-900 to-orange-950 text-white shadow-md shadow-orange-500/20"
                      : "border-slate-200 bg-amber-50/40 text-slate-800 hover:border-amber-400 hover:bg-amber-50"
                  }`}
                >
                  <div
                    className={`mb-2 h-1.5 w-10 rounded-full bg-gradient-to-r ${opt.accent}`}
                  />
                  <div className="text-sm font-bold">{opt.label}</div>
                  <div
                    className={`mt-1 text-xs ${
                      active ? "text-amber-100/90" : "text-slate-500"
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
        <div className="space-y-3 rounded-2xl border border-sky-100 bg-sky-50/50 p-4">
          <div>
            <label className="mb-1 block text-sm font-bold text-slate-900">
              Estimasi Area / Zona
            </label>
            <select
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-100 px-3 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-200"
            >
              Cek rute &amp; jarak aktual di Google Maps →
            </a>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Lokasi Jemput
              </label>
              <input
                type="text"
                required
                placeholder="Cth: Condongcatur, Sleman"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Lokasi Tujuan
              </label>
              <input
                type="text"
                required
                placeholder="Cth: Kasihan, Bantul"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>
        </div>

        {/* 3. Tenaga Angkut */}
        <div>
          <label className="mb-1 block text-sm font-bold text-slate-900">
            Pilihan Tenaga Angkut
          </label>
          <select
            value={laborType}
            onChange={(e) => setLaborType(e.target.value as LaborType)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          >
            {LABOR_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} ({opt.fee === 0 ? "Rp 0" : `+${formatRupiah(opt.fee)}`})
              </option>
            ))}
          </select>
        </div>

        {/* 4. Identitas & Jadwal */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">
              Nama Anda
            </label>
            <input
              type="text"
              required
              placeholder="Cth: Budi"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">
              Rencana Tanggal &amp; Jam
            </label>
            <input
              type="text"
              required
              placeholder="Cth: Besok, 09.00 WIB"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700">
            Catatan Akses / Muatan
          </label>
          <textarea
            rows={2}
            placeholder="Cth: Kos lantai 2, gang sempit/portal, perkiraan 8 kardus + kasur"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </div>

        {/* 5. Ringkasan Estimasi 1 Rit */}
        <div className="rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-50 via-orange-50/70 to-yellow-50 p-4">
          <div className="flex justify-between text-sm text-slate-700">
            <span>Estimasi Ongkos Jalan (1 Rit)</span>
            <span className="font-semibold">{formatRupiah(routeEstimate)}</span>
          </div>
          <div className="mt-1 flex justify-between text-sm text-slate-700">
            <span>Tenaga Angkut</span>
            <span className="font-semibold">{formatRupiah(selectedLabor.fee)}</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-amber-200 pt-3">
            <span className="text-sm font-bold text-slate-900">
              Estimasi Awal (1 Rit)
            </span>
            <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-base font-extrabold text-amber-300">
              {formatRupiah(totalEstimate)}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            <strong>Catatan:</strong> Harga di atas adalah estimasi untuk{" "}
            <strong>1 kali jalan (1 rit)</strong>. Jika di lokasi muatan
            melebihi kapasitas bak (perlu bolak-balik/rit ke-2) atau akses angkut
            butuh penyesuaian, akan didiskusikan dulu sebelum barang dimuat.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60"
        >
          {isSubmitting ? "Menyiapkan pesan..." : "Kirim & Cek Jadwal via WhatsApp"}
        </button>
      </form>
    </div>
  );
}

export default function App() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-amber-100/70 via-orange-50/50 to-slate-100 px-4 py-8">
      <AngkutinAjaCalculator whatsappNumber="6282341219655" />
    </main>
  );
}
