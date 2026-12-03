import type { Metadata } from "next";
import type { ReactNode } from "react";

import { getAppName } from "@/shared/config/app-config";
import { QueryProvider } from "@/shared/providers/query-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: getAppName(),
  description: "Plataforma de gestión multi-tenant",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
