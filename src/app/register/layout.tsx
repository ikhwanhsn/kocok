import type { ReactNode } from "react";
import { PollarProvider } from "@/components/providers/pollar-provider";

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return <PollarProvider>{children}</PollarProvider>;
}
