import type { MetadataRoute } from "next";

// Ficha do aplicativo instalável. Não tem nenhum dado do sistema.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Associação Estância da Lagoa",
    short_name: "Estância",
    description: "Sistema da Associação Estância da Lagoa",
    lang: "pt-BR",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    background_color: "#f3f1ea",
    theme_color: "#0e5a66",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/icone-mascara-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
