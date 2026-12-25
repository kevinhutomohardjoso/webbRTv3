import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import {
  computeKasSummary,
  computeStatusIuran,
  formatWaKasReport,
  metodeToSumberDana,
  parseRupiahInteger,
} from "@/lib/keuangan";
import { isOperationalWriteAllowed, isStaffOrSuperAdmin } from "@/lib/rbac";
import { claimIdempotencyKey, withDistributedLock } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import type {
  JenisIuran,
  MetodePembayaran,
  StatusHunian,
  SumberDana,
} from "@/lib/types";

export async function GET(req: NextRequest) {
  const session = await getCurrentSession("staff");
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const from = req.nextUrl.searchParams.get("from") || "";
  const to = req.nextUrl.searchParams.get("to") || "";

  const store = getDataStore();
  const [pengaturan, rumah, tarif, iuran, pembayaran, kas] = await Promise.all([
    store.getPengaturan(),
    store.listRumah(),
    store.listTarifIuran(),
    store.listIuran(),
    store.listPembayaran(),
    store.listKasRt(),
  ]);

  const filteredKas = kas.filter((tx) => {
    if (from && tx.tanggal_transaksi < from) return false;
    if (to && tx.tanggal_transaksi > to) return false;
    return true;
  });

  const saldoAwalTunai = Number(pengaturan.saldo_awal_tunai || "0") || 0;
  const saldoAwalRekening = Number(pengaturan.saldo_awal_rekening || "0") || 0;
  const summary = computeKasSummary(
    filteredKas,
    saldoAwalTunai,
    saldoAwalRekening
  );

  const lunasCount = iuran.filter((i) => i.status === "lunas").length;
  const activeIuranCount = iuran.filter((i) => i.status !== "dibatalkan").length;
  const periodeLabel =
    from || to ? `${from || "Awal"} s.d. ${to || "Sekarang"}` : "Semua Periode";

  const waReport = formatWaKasReport({
    namaRt: pengaturan.nama_rt || session.rtId,
    periodeLabel,
    summary,
    iuranLunasCount: lunasCount,
    iuranTotalCount: activeIuranCount,
  });

  return NextResponse.json({
    rumah: rumah.map((r) => ({
      id: r.id,
      blok_rumah: r.blok_rumah,
      status_hunian: r.status_hunian,
      is_active: r.is_active,
    })),
    tarif,
    iuran,
    pembayaran,
    kas: filteredKas,
    summary,
    waReport,
  });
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
    if (action === "create_tarif") {
      const nominal = parseRupiahInteger(body.nominal);
      if (!nominal) {
        return NextResponse.json(
          { error: "Nominal tarif harus bilangan bulat Rupiah positif." },
          { status: 400 }
        );
      }
      const kategoriRumah = String(body.kategori_rumah || "rumah_tetap") as StatusHunian;
      if (!["rumah_tetap", "rumah_kosong", "kontrakan"].includes(kategoriRumah)) {
        return NextResponse.json(
          { error: "Kategori rumah tidak valid." },
          { status: 400 }
        );
      }
      const tanggalTagih = Math.min(28, Math.max(1, Number(body.tanggal_tagih || 1)));
      const berlakuMulai = String(body.berlaku_mulai || "").trim();
      if (!/^\d{4}-\d{2}$/.test(berlakuMulai)) {
        return NextResponse.json(
          { error: "Format berlaku_mulai harus YYYY-MM." },
          { status: 400 }
        );
      }

      const rec = await store.createTarifIuran({
        rt_id: session.rtId,
        kategori_rumah: kategoriRumah,
        nominal,
        tanggal_tagih: tanggalTagih,
        otomatis_aktif: Boolean(body.otomatis_aktif ?? true),
        berlaku_mulai: berlakuMulai,
        created_by: session.userId,
      });

      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "CREATE_TARIF_IURAN",
        entity_type: "tarif_iuran",
        entity_id: rec.id,
        summary: `Tarif baru ${kategoriRumah}: Rp ${nominal} (mulai ${berlakuMulai}, otomatis=${rec.otomatis_aktif}).`,
        request_id: requestId,
        ip_address: ipAddress,
      });

      return NextResponse.json({ tarif: rec }, { status: 201 });
    }

    if (action === "generate_rutin") {
      const periode = String(body.periode || "").trim();
      if (!/^\d{4}-\d{2}$/.test(periode)) {
        return NextResponse.json(
          { error: "Format periode harus YYYY-MM." },
          { status: 400 }
        );
      }

      const result = await withDistributedLock(
        `iuran-gen:${session.rtId}:${periode}`,
        async () => {
          const [rumahList, tarifList, existingIuran] = await Promise.all([
            store.listRumah(),
            store.listTarifIuran(),
            store.listIuran(),
          ]);

          const activeRumah = rumahList.filter((r) => r.is_active);
          let createdCount = 0;
          let skippedCount = 0;

          for (const r of activeRumah) {
            const exists = existingIuran.some(
              (i) =>
                i.rumah_id === r.id &&
                i.jenis_iuran === "rutin" &&
                i.kategori_iuran === "iuran_bulanan" &&
                i.periode === periode
            );
            if (exists) {
              skippedCount += 1;
              continue;
            }

            const matchingTarifs = tarifList
              .filter(
                (t) =>
                  t.kategori_rumah === r.status_hunian &&
                  t.otomatis_aktif &&
                  t.berlaku_mulai <= periode
              )
              .sort((a, b) =>
                b.berlaku_mulai.localeCompare(a.berlaku_mulai) ||
                b.created_at.localeCompare(a.created_at)
              );

            const activeTarif = matchingTarifs[0];
            if (!activeTarif) {
              skippedCount += 1;
              continue;
            }

            const dueDay = String(
              Math.min(28, Math.max(1, activeTarif.tanggal_tagih + 9))
            ).padStart(2, "0");

            await store.createIuran({
              rt_id: session.rtId,
              rumah_id: r.id,
              jenis_iuran: "rutin",
              kategori_iuran: "iuran_bulanan",
              periode,
              deskripsi: `Iuran rutin periode ${periode}`,
              nominal_tagihan: activeTarif.nominal,
              nominal_terbayar: 0,
              status: "belum_bayar",
              tanggal_jatuh_tempo: `${periode}-${dueDay}`,
              created_by: session.userId,
              updated_by: session.userId,
            });
            createdCount += 1;
          }

          await store.appendLog({
            rt_id: session.rtId,
            actor_user_id: session.userId,
            actor_role: session.role,
            action: "GENERATE_IURAN_RUTIN",
            entity_type: "iuran",
            entity_id: periode,
            summary: `Generate tagihan rutin ${periode}: ${createdCount} dibuat, ${skippedCount} dilewati.`,
            request_id: requestId,
            ip_address: ipAddress,
          });

          return { createdCount, skippedCount };
        }
      );

      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "create_iuran") {
      const rumahId = String(body.rumah_id || "").trim();
      const periode = String(body.periode || "").trim();
      const jenis = String(body.jenis_iuran || "insidental") as JenisIuran;
      const kategori = String(body.kategori_iuran || "iuran_insidental").trim();
      const nominal = parseRupiahInteger(body.nominal_tagihan);
      if (!rumahId || !/^\d{4}-\d{2}$/.test(periode) || !nominal) {
        return NextResponse.json(
          { error: "Rumah, periode (YYYY-MM), dan nominal integer wajib valid." },
          { status: 400 }
        );
      }

      const rumah = await store.findRumahById(rumahId);
      if (!rumah) {
        return NextResponse.json(
          { error: "Rumah tidak ditemukan." },
          { status: 404 }
        );
      }

      const created = await withDistributedLock(`iuran:${session.rtId}`, async () => {
        const existing = await store.listIuran(rumahId);
        if (
          existing.some(
            (i) =>
              i.jenis_iuran === jenis &&
              i.kategori_iuran === kategori &&
              i.periode === periode
          )
        ) {
          throw new Error("DUPLICATE:Tagihan untuk rumah, jenis, kategori, dan periode ini sudah ada.");
        }

        return store.createIuran({
          rt_id: session.rtId,
          rumah_id: rumahId,
          jenis_iuran: jenis,
          kategori_iuran: kategori,
          periode,
          deskripsi: String(body.deskripsi || `Iuran ${kategori} ${periode}`).trim(),
          nominal_tagihan: nominal,
          nominal_terbayar: 0,
          status: "belum_bayar",
          tanggal_jatuh_tempo: String(body.tanggal_jatuh_tempo || `${periode}-20`),
          created_by: session.userId,
          updated_by: session.userId,
        });
      });

      return NextResponse.json({ iuran: created }, { status: 201 });
    }

    if (action === "record_pembayaran" || action === "approve_pembayaran") {
      const claimed = await claimIdempotencyKey(`keu:${requestId}`, 300);
      if (!claimed) {
        return NextResponse.json(
          { error: "Permintaan duplikat terdeteksi dan diabaikan." },
          { status: 409 }
        );
      }

      const result = await withDistributedLock(`kas:${session.rtId}`, async () => {
        if (action === "approve_pembayaran") {
          const pembayaranId = String(body.pembayaran_id || "");
          const pay = await store.findPembayaranById(pembayaranId);
          if (!pay) throw new Error("NOT_FOUND:Pembayaran tidak ditemukan.");
          if (pay.status !== "menunggu") {
            throw new Error("CONFLICT:Pembayaran ini sudah diproses sebelumnya.");
          }
          const iuran = await store.findIuranById(pay.iuran_id);
          if (!iuran) throw new Error("NOT_FOUND:Tagihan iuran tidak ditemukan.");

          const kas = await store.appendKasRt({
            rt_id: session.rtId,
            tanggal_transaksi: pay.tanggal_bayar,
            jenis_transaksi: "pemasukan",
            kategori: iuran.jenis_iuran === "rutin" ? "Iuran rutin" : "Iuran insidental",
            deskripsi: `Pembayaran ${iuran.deskripsi} (Disetujui)`,
            nominal: pay.nominal_bayar,
            sumber_dana: metodeToSumberDana(pay.metode_pembayaran),
            referensi_tipe: "pembayaran_iuran",
            referensi_id: pay.id,
            related_transaction_id: null,
            request_id: requestId,
            status: "aktif",
            created_by: session.userId,
          });

          const nextTerbayar = iuran.nominal_terbayar + pay.nominal_bayar;
          const updatedIuran = await store.updateIuran(iuran.id, {
            nominal_terbayar: nextTerbayar,
            status: computeStatusIuran(iuran.nominal_tagihan, nextTerbayar),
            updated_by: session.userId,
          });

          const updatedPay = await store.updatePembayaran(pay.id, {
            status: "disetujui",
            kas_transaction_id: kas.id,
            diperiksa_oleh: session.userId,
            diperiksa_at: new Date().toISOString(),
          });

          await store.appendLog({
            rt_id: session.rtId,
            actor_user_id: session.userId,
            actor_role: session.role,
            action: "APPROVE_PEMBAYARAN_IURAN",
            entity_type: "pembayaran_iuran",
            entity_id: pay.id,
            summary: `Menyetujui pembayaran Rp ${pay.nominal_bayar} -> Kas ${kas.id}.`,
            request_id: requestId,
            ip_address: ipAddress,
          });

          return { pembayaran: updatedPay, iuran: updatedIuran, kas };
        }

        // Direct staff recording -> immediately approved + kas appended
        const iuranId = String(body.iuran_id || "");
        const nominal = parseRupiahInteger(body.nominal_bayar);
        const metode = String(body.metode_pembayaran || "tunai") as MetodePembayaran;
        if (!iuranId || !nominal) {
          throw new Error("BAD_REQUEST:Tagihan dan nominal integer positif wajib diisi.");
        }
        const iuran = await store.findIuranById(iuranId);
        if (!iuran) throw new Error("NOT_FOUND:Tagihan iuran tidak ditemukan.");
        if (iuran.status === "dibatalkan") {
          throw new Error("BAD_REQUEST:Tagihan sudah dibatalkan.");
        }

        const tanggalBayar = String(
          body.tanggal_bayar || new Date().toISOString().slice(0, 10)
        );
        const nowIso = new Date().toISOString();

        const pay = await store.createPembayaran({
          rt_id: session.rtId,
          iuran_id: iuran.id,
          rumah_id: iuran.rumah_id,
          nominal_bayar: nominal,
          metode_pembayaran: metode,
          tanggal_bayar: tanggalBayar,
          kas_transaction_id: null,
          status: "disetujui",
          request_id: requestId,
          catatan: String(body.catatan || "").trim(),
          bukti_file_id: null,
          alasan_ditolak: null,
          diperiksa_oleh: session.userId,
          diperiksa_at: nowIso,
          created_by: session.userId,
        });

        const kas = await store.appendKasRt({
          rt_id: session.rtId,
          tanggal_transaksi: tanggalBayar,
          jenis_transaksi: "pemasukan",
          kategori: iuran.jenis_iuran === "rutin" ? "Iuran rutin" : "Iuran insidental",
          deskripsi: `Pembayaran ${iuran.deskripsi}`,
          nominal,
          sumber_dana: metodeToSumberDana(metode),
          referensi_tipe: "pembayaran_iuran",
          referensi_id: pay.id,
          related_transaction_id: null,
          request_id: `${requestId}-kas`,
          status: "aktif",
          created_by: session.userId,
        });

        await store.updatePembayaran(pay.id, { kas_transaction_id: kas.id });

        const nextTerbayar = iuran.nominal_terbayar + nominal;
        const updatedIuran = await store.updateIuran(iuran.id, {
          nominal_terbayar: nextTerbayar,
          status: computeStatusIuran(iuran.nominal_tagihan, nextTerbayar),
          updated_by: session.userId,
        });

        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "RECORD_PEMBAYARAN_IURAN",
          entity_type: "pembayaran_iuran",
          entity_id: pay.id,
          summary: `Mencatat pembayaran Rp ${nominal} (${metode}) -> Kas ${kas.id}.`,
          request_id: requestId,
          ip_address: ipAddress,
        });

        return { pembayaran: pay, iuran: updatedIuran, kas };
      });

      return NextResponse.json({ ok: true, ...result }, { status: 201 });
    }

    if (action === "reject_pembayaran") {
      const pembayaranId = String(body.pembayaran_id || "");
      const alasan = String(body.alasan_ditolak || "").trim();
      if (!pembayaranId || !alasan) {
        return NextResponse.json(
          { error: "Alasan penolakan wajib diisi." },
          { status: 400 }
        );
      }
      const pay = await store.findPembayaranById(pembayaranId);
      if (!pay) {
        return NextResponse.json(
          { error: "Pembayaran tidak ditemukan." },
          { status: 404 }
        );
      }
      if (pay.status !== "menunggu") {
        return NextResponse.json(
          { error: "Pembayaran sudah diproses sebelumnya." },
          { status: 409 }
        );
      }
      const updated = await store.updatePembayaran(pay.id, {
        status: "ditolak",
        alasan_ditolak: alasan,
        diperiksa_oleh: session.userId,
        diperiksa_at: new Date().toISOString(),
      });
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "REJECT_PEMBAYARAN_IURAN",
        entity_type: "pembayaran_iuran",
        entity_id: pay.id,
        summary: `Menolak bukti pembayaran Rp ${pay.nominal_bayar}. Alasan: ${alasan}.`,
        request_id: requestId,
        ip_address: ipAddress,
      });
      return NextResponse.json({ ok: true, pembayaran: updated });
    }

    if (action === "create_kas") {
      const claimed = await claimIdempotencyKey(`kas:${requestId}`, 300);
      if (!claimed) {
        return NextResponse.json(
          { error: "Transaksi duplikat terdeteksi." },
          { status: 409 }
        );
      }

      const nominal = parseRupiahInteger(body.nominal);
      const jenis = String(body.jenis_transaksi || "pemasukan");
      const sumberDana = String(body.sumber_dana || "tunai") as SumberDana;
      const kategori = String(body.kategori || "").trim();
      const deskripsi = String(body.deskripsi || "").trim();
      const tanggal = String(
        body.tanggal_transaksi || new Date().toISOString().slice(0, 10)
      );

      if (!nominal || !kategori || !["pemasukan", "pengeluaran"].includes(jenis)) {
        return NextResponse.json(
          { error: "Jenis, kategori, dan nominal integer positif wajib diisi." },
          { status: 400 }
        );
      }

      const rec = await withDistributedLock(`kas:${session.rtId}`, async () => {
        const tx = await store.appendKasRt({
          rt_id: session.rtId,
          tanggal_transaksi: tanggal,
          jenis_transaksi: jenis as "pemasukan" | "pengeluaran",
          kategori,
          deskripsi: deskripsi || kategori,
          nominal,
          sumber_dana: sumberDana,
          referensi_tipe: "manual",
          referensi_id: requestId,
          related_transaction_id: null,
          request_id: requestId,
          status: "aktif",
          created_by: session.userId,
        });

        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "APPEND_KAS_RT",
          entity_type: "kas_rt",
          entity_id: tx.id,
          summary: `Kas ${jenis} Rp ${nominal} (${sumberDana}) - ${kategori}.`,
          request_id: requestId,
          ip_address: ipAddress,
        });
        return tx;
      });

      return NextResponse.json({ kas: rec }, { status: 201 });
    }

    if (action === "cancel_kas") {
      // Append-only reversal: never deletes or edits the original kas row!
      const relatedId = String(body.related_transaction_id || "");
      const alasan = String(body.alasan || "").trim();
      if (!relatedId || !alasan) {
        return NextResponse.json(
          { error: "ID transaksi asal dan alasan pembatalan wajib diisi." },
          { status: 400 }
        );
      }

      const reversal = await withDistributedLock(`kas:${session.rtId}`, async () => {
        const orig = await store.findKasById(relatedId);
        if (!orig) throw new Error("NOT_FOUND:Transaksi kas tidak ditemukan.");
        if (orig.jenis_transaksi === "pembatalan") {
          throw new Error("BAD_REQUEST:Tidak dapat membatalkan record pembatalan.");
        }
        const all = await store.listKasRt();
        if (
          all.some(
            (k) =>
              k.jenis_transaksi === "pembatalan" &&
              k.related_transaction_id === orig.id
          )
        ) {
          throw new Error("CONFLICT:Transaksi ini sudah pernah dibatalkan.");
        }

        const tx = await store.appendKasRt({
          rt_id: session.rtId,
          tanggal_transaksi: new Date().toISOString().slice(0, 10),
          jenis_transaksi: "pembatalan",
          kategori: `Pembatalan: ${orig.kategori}`,
          deskripsi: `${alasan} (Ref: ${orig.id})`,
          nominal: orig.nominal,
          sumber_dana: orig.sumber_dana,
          referensi_tipe: "pembatalan",
          referensi_id: orig.id,
          related_transaction_id: orig.id,
          request_id: requestId,
          status: "aktif",
          created_by: session.userId,
        });

        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "CANCEL_KAS_RT",
          entity_type: "kas_rt",
          entity_id: tx.id,
          summary: `Pembatalan append-only transaksi ${orig.id} (Rp ${orig.nominal}). Alasan: ${alasan}.`,
          request_id: requestId,
          ip_address: ipAddress,
        });
        return tx;
      });

      return NextResponse.json({ ok: true, kas: reversal }, { status: 201 });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal memproses operasi keuangan.";
    if (msg.startsWith("DUPLICATE:") || msg.startsWith("CONFLICT:")) {
      return NextResponse.json({ error: msg.split(":").slice(1).join(":") }, { status: 409 });
    }
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice("NOT_FOUND:".length) }, { status: 404 });
    }
    if (msg.startsWith("BAD_REQUEST:")) {
      return NextResponse.json({ error: msg.slice("BAD_REQUEST:".length) }, { status: 400 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
