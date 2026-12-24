import { NextRequest, NextResponse } from "next/server";
import { loginWargaOrPengurus, setSessionCookie } from "@/lib/auth";
import { getClientMeta } from "@/lib/request";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      identifier?: string;
      credential?: string;
    };

    if (!body.identifier?.trim() || !body.credential?.trim()) {
      return NextResponse.json(
        { error: "Isi ID login dan PIN / kata sandi." },
        { status: 400 }
      );
    }

    const { ipAddress, deviceLabel } = getClientMeta(req);
    const result = await loginWargaOrPengurus({
      identifier: body.identifier,
      credential: body.credential,
      ipAddress,
      deviceLabel,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    await setSessionCookie(result.jwt);

    return NextResponse.json({
      user: {
        id: result.session.userId,
        nama: result.session.nama,
        username: result.session.username,
        role: result.session.role,
        rumahId: result.session.rumahId,
        mustChangeCredential: result.session.mustChangeCredential,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memproses login.",
      },
      { status: 500 }
    );
  }
}
