import { NextRequest, NextResponse } from "next/server";
import { loginSuperAdmin, setSessionCookie } from "@/lib/auth";
import { getClientMeta } from "@/lib/request";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      username?: string;
      password?: string;
    };

    if (!body.username?.trim() || !body.password?.trim()) {
      return NextResponse.json(
        { error: "Isi username dan kata sandi." },
        { status: 400 }
      );
    }

    const { ipAddress, deviceLabel } = getClientMeta(req);
    const result = await loginSuperAdmin({
      username: body.username,
      password: body.password,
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
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat masuk sebagai Super Admin.",
      },
      { status: 500 }
    );
  }
}
