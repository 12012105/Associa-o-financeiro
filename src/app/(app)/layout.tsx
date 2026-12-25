import { exigirUsuario } from "@/lib/auth";
import { ambienteDeTestes } from "@/lib/ambiente";
import { MENU, MENU_PORTAL, PAPEIS_EQUIPE, ROTULO_PAPEL } from "@/lib/papeis";
import { Casca } from "@/components/Casca";

// Todas as telas internas dependem da sessão: nunca são pré-geradas no build.
export const dynamic = "force-dynamic";

export default async function LayoutApp({
  children,
}: {
  children: React.ReactNode;
}) {
  const { perfil } = await exigirUsuario();
  const menuAdmin = MENU.filter((i) => i.papeis.includes(perfil.role));
  const menuPortal = MENU_PORTAL.filter((i) => i.papeis.includes(perfil.role));

  return (
    <Casca
      nome={perfil.full_name || perfil.email}
      rotuloPapel={ROTULO_PAPEL[perfil.role]}
      teste={ambienteDeTestes()}
      pedirSenha={PAPEIS_EQUIPE.some((p) => p === perfil.role)}
      menuAdmin={menuAdmin}
      menuPortal={menuPortal}
    >
      {children}
    </Casca>
  );
}
