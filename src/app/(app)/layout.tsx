import { Sidebar } from "@/components/layout/Sidebar";
import { exigirUsuario } from "@/lib/sessao";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await exigirUsuario();

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
