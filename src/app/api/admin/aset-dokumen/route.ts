import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { parseRupiahInteger } from "@/lib/keuangan";
import { isOperationalWriteAllowed, isStaffOrSuperAdmin } from "@/lib/rbac";
import { claimIdempotencyKey, withDistributedLock } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import type {
  JenisAset,
  JenisMutasiStok,
  StatusPengumuman,
  SumberDana,
} from "@/lib/types";

export async function GET() {
  const session = await getCurrentSession("staff");
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const store = getDataStore();
  const [aset, mutasi, tataTertib, notulensi] = await Promise.all([
    store.listAset(),
    store.listStokMutasi(),
    store.listTataTertib(),
    store.listNotulensi(),
  ]);

  return NextResponse.json({ aset, mutasi, tataTertib, notulensi });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession("staff");
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const store = getDataStore();
  const license = await store.getLicenseStatus();
  if (!isOperationalWriteAllowed(license)) {
    return NextResponse.json(
      { error: "Aplikasi sedang dalam mode baca saja (lisensi tidak aktif)." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const action = String(body.action || "");
  const requestId = String(body.request_id || randomUUID());
  const { ipAddress } = getClientMeta(req);

  try {
    if (action === "create_aset") {
      const nama = String(body.nama_aset || "").trim();
      const jenisAset = String(body.jenis_aset || "inventaris_pinjaman") as JenisAset;
      const jumlah = Number(body.jumlah_awal || 0);
      const isPembelian = Boolean(body.catat_pembelian_kas);
      const sumberDana = String(body.sumber_dana || "tunai") as SumberDana;

      if (!nama || !["inventaris_pinjaman", "habis_pakai"].includes(jenisAset)) {
        return NextResponse.json({ error: "Nama dan jenis aset wajib valid." }, { status: 400 });
      }
      if (!Number.isSafeInteger(jumlah) || jumlah < 0) {
        return NextResponse.json({ error: "Jumlah awal harus bilangan bulat >= 0." }, { status: 400 });
      }

      let totalHarga = 0;
      if (isPembelian) {
        const parsed = parseRupiahInteger(body.total_harga);
        if (!parsed) {
          return NextResponse.json(
            { error: "Total harga pembelian harus integer Rupiah positif." },
            { status: 400 }
          );
        }
        totalHarga = parsed;
      }

      const claimed = await claimIdempotencyKey(`aset:${requestId}`, 300);
      if (!claimed) {
        return NextResponse.json({ error: "Permintaan duplikat terdeteksi." }, { status: 409 });
      }

      const result = await withDistributedLock(`kas:${session.rtId}`, async () => {
        let kasId: string | null = null;
        if (isPembelian && totalHarga > 0) {
          const kas = await store.appendKasRt({
            rt_id: session.rtId,
            tanggal_transaksi: new Date().toISOString().slice(0, 10),
            jenis_transaksi: "pengeluaran",
            kategori: "Pembelian aset/stok",
            deskripsi: `Pembelian ${nama} (${jumlah} ${String(body.satuan || "unit")})`,
            nominal: totalHarga,
            sumber_dana: sumberDana,
            referensi_tipe: "aset",
            referensi_id: requestId,
            related_transaction_id: null,
            request_id: `${requestId}-kas`,
            status: "aktif",
            created_by: session.userId,
          });
          kasId = kas.id;
        }

        const aset = await store.createAset({
          rt_id: session.rtId,
          nama_aset: nama,
          kategori: String(body.kategori || "Umum").trim(),
          jenis_aset: jenisAset,
          satuan: String(body.satuan || "unit").trim(),
          jumlah_tersedia: jumlah,
          lokasi: String(body.lokasi || "Gudang RT").trim(),
          kondisi: String(body.kondisi || "Baik").trim(),
          status: "aktif",
          tanggal_perolehan: new Date().toISOString().slice(0, 10),
          nilai_perolehan: totalHarga,
          kas_transaction_id: kasId,
          catatan: String(body.catatan || "").trim(),
          is_active: true,
          created_by: session.userId,
          updated_by: session.userId,
        });

        await store.appendStokMutasi({
          rt_id: session.rtId,
          aset_id: aset.id,
          jenis_mutasi: isPembelian ? "pembelian" : "stok_awal",
          jumlah,
          arah: "masuk",
          referensi_id: aset.id,
          kas_transaction_id: kasId,
          request_id: requestId,
          catatan: isPembelian
            ? `Pembelian baru terhubung ke kas ${kasId}`
            : "Stok awal tanpa mengurangi saldo kas",
          created_by: session.userId,
        });

        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "CREATE_ASET",
          entity_type: "aset",
          entity_id: aset.id,
          summary: `Aset "${aset.nama_aset}" (${jumlah} ${aset.satuan})${kasId ? ` + Kas keluar Rp ${totalHarga}` : " (stok awal)"}.`,
          request_id: requestId,
          ip_address: ipAddress,
        });

        return { aset, kasId };
      });

      return NextResponse.json({ ok: true, ...result }, { status: 201 });
    }

    if (action === "mutate_stok") {
      const asetId = String(body.aset_id || "");
      const jenis = String(body.jenis_mutasi || "") as JenisMutasiStok;
      const jumlah = Number(body.jumlah || 0);

      if (!asetId || !Number.isSafeInteger(jumlah) || jumlah <= 0) {
        return NextResponse.json(
          { error: "ID aset dan jumlah integer positif wajib valid." },
          { status: 400 }
        );
      }

      const outTypes = new Set<JenisMutasiStok>(["pemakaian", "peminjaman"]);
      const inTypes = new Set<JenisMutasiStok>(["pembelian", "pengembalian", "stok_awal"]);
      if (!outTypes.has(jenis) && !inTypes.has(jenis) && jenis !== "penyesuaian") {
        return NextResponse.json({ error: "Jenis mutasi tidak valid." }, { status: 400 });
      }
      const arah: "masuk" | "keluar" =
        jenis === "penyesuaian"
          ? body.arah === "keluar"
            ? "keluar"
            : "masuk"
          : outTypes.has(jenis)
          ? "keluar"
          : "masuk";

      let kasNominal = 0;
      if (jenis === "pembelian") {
        const parsed = parseRupiahInteger(body.total_harga);
        if (!parsed) {
          return NextResponse.json(
            { error: "Pembelian stok wajib menyertakan total_harga integer Rupiah positif." },
            { status: 400 }
          );
        }
        kasNominal = parsed;
      }

      const claimed = await claimIdempotencyKey(`stok:${requestId}`, 300);
      if (!claimed) {
        return NextResponse.json({ error: "Mutasi duplikat terdeteksi." }, { status: 409 });
      }

      const result = await withDistributedLock(`kas:${session.rtId}`, async () => {
        const aset = await store.findAsetById(asetId);
        if (!aset) throw new Error("NOT_FOUND:Aset tidak ditemukan.");

        const nextJumlah =
          arah === "masuk"
            ? aset.jumlah_tersedia + jumlah
            : aset.jumlah_tersedia - jumlah;
        if (nextJumlah < 0) {
          throw new Error("BAD_REQUEST:Jumlah stok tidak mencukupi.");
        }

        let kasId: string | null = null;
        if (jenis === "pembelian" && kasNominal > 0) {
          const kas = await store.appendKasRt({
            rt_id: session.rtId,
            tanggal_transaksi: new Date().toISOString().slice(0, 10),
            jenis_transaksi: "pengeluaran",
            kategori: "Pembelian stok",
            deskripsi: `Restock ${aset.nama_aset} (+${jumlah} ${aset.satuan})`,
            nominal: kasNominal,
            sumber_dana: String(body.sumber_dana || "tunai") as SumberDana,
            referensi_tipe: "stok",
            referensi_id: aset.id,
            related_transaction_id: null,
            request_id: `${requestId}-kas`,
            status: "aktif",
            created_by: session.userId,
          });
          kasId = kas.id;
        }

        const updatedAset = await store.updateAset(aset.id, {
          jumlah_tersedia: nextJumlah,
          updated_by: session.userId,
        });

        const mutasi = await store.appendStokMutasi({
          rt_id: session.rtId,
          aset_id: aset.id,
          jenis_mutasi: jenis,
          jumlah,
          arah,
          referensi_id: aset.id,
          kas_transaction_id: kasId,
          request_id: requestId,
          catatan: String(body.catatan || "").trim(),
          created_by: session.userId,
        });

        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "MUTATE_STOK",
          entity_type: "stok",
          entity_id: mutasi.id,
          summary: `Mutasi ${jenis} (${arah}) ${jumlah} ${aset.satuan} pada ${aset.nama_aset}. Sisa: ${nextJumlah}.`,
          request_id: requestId,
          ip_address: ipAddress,
        });

        return { aset: updatedAset, mutasi };
      });

      return NextResponse.json({ ok: true, ...result }, { status: 201 });
    }

    if (action === "create_tata_tertib") {
      const judul = String(body.judul || "").trim();
      const isi = String(body.isi || "").trim();
      const status = String(body.status || "terbit") as StatusPengumuman;
      if (!judul || !isi || !["draft", "terbit", "arsip"].includes(status)) {
        return NextResponse.json({ error: "Judul, isi, dan status wajib valid." }, { status: 400 });
      }
      const rec = await store.createTataTertib({
        rt_id: session.rtId,
        judul,
        isi,
        status,
        created_by: session.userId,
        updated_by: session.userId,
      });
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "CREATE_TATA_TERTIB",
        entity_type: "tata_tertib",
        entity_id: rec.id,
        summary: `Tata tertib "${rec.judul}" ditambahkan (${status}).`,
        request_id: requestId,
        ip_address: ipAddress,
      });
      return NextResponse.json({ tataTertib: rec }, { status: 201 });
    }

    if (action === "set_tata_tertib_status") {
      const id = String(body.id || "");
      const status = String(body.status || "") as StatusPengumuman;
      if (!id || !["draft", "terbit", "arsip"].includes(status)) {
        return NextResponse.json({ error: "Parameter tidak valid." }, { status: 400 });
      }
      try {
        const rec = await store.updateTataTertib(id, { status, updated_by: session.userId });
        return NextResponse.json({ tataTertib: rec });
      } catch {
        return NextResponse.json({ error: "Tata tertib tidak ditemukan." }, { status: 404 });
      }
    }

    if (action === "create_notulensi") {
      const judul = String(body.judul_rapat || "").trim();
      const tanggal = String(body.tanggal_rapat || "").trim();
      const ringkasan = String(body.ringkasan || "").trim();
      if (!judul || !tanggal || !ringkasan) {
        return NextResponse.json({ error: "Judul, tanggal, dan ringkasan rapat wajib diisi." }, { status: 400 });
      }
      const rec = await store.createNotulensi({
        rt_id: session.rtId,
        judul_rapat: judul,
        tanggal_rapat: tanggal,
        ringkasan,
        file_id: null,
        created_by: session.userId,
        updated_by: session.userId,
      });
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "CREATE_NOTULENSI",
        entity_type: "notulensi",
        entity_id: rec.id,
        summary: `Notulensi "${rec.judul_rapat}" (${rec.tanggal_rapat}) disimpan.`,
        request_id: requestId,
        ip_address: ipAddress,
      });
      return NextResponse.json({ notulensi: rec }, { status: 201 });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal memproses permintaan.";
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice("NOT_FOUND:".length) }, { status: 404 });
    }
    if (msg.startsWith("BAD_REQUEST:")) {
      return NextResponse.json({ error: msg.slice("BAD_REQUEST:".length) }, { status: 400 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
