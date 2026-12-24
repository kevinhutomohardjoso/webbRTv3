"use client";

import React from "react";
import { LoginModal } from "./LoginModal";

export function LoginPageClient({ waAdminPhone }: { waAdminPhone: string }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 20% 20%, #03624C 0, #032221 45%, #021B1A 100%)",
        position: "relative",
      }}
    >
      <p
        style={{
          position: "absolute",
          left: 24,
          top: 20,
          color: "#2FA98C",
          fontSize: 13,
        }}
      >
        /login
      </p>
      <LoginModal
        open={true}
        closable={false}
        waAdminPhone={waAdminPhone}
      />
    </div>
  );
}
