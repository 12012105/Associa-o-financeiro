import type { Metadata, Viewport } from "next";
import { Aplicativo } from "@/components/app/Aplicativo";
import { VigiaDeTela } from "@/components/VigiaDeTela";
import { GUARDAR_CONVITE } from "@/components/app/convite";
import "./globals.css";

export const metadata: Metadata = {
  title: "Associação Estância da Lagoa",
  description: "Sistema financeiro da associação de proprietários",
  applicationName: "Associação Estância da Lagoa",
  appleWebApp: { capable: true, title: "Estância", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: { icon: [{ url: "/icones/icone-32.png", sizes: "32x32" }, { url: "/icones/icone.svg", type: "image/svg+xml" }], apple: "/icones/icone-apple-180.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0e5a66",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>
        <script dangerouslySetInnerHTML={{ __html: GUARDAR_CONVITE }} />
        {children}
        <Aplicativo />
        <VigiaDeTela />
      </body>
    </html>
  );
}
