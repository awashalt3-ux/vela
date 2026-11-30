import type { Metadata } from "next";
import { UnlockScreen } from "@/components/auth/unlock-screen";

export const metadata: Metadata = {
  title: "Accès protégé",
};

export default function UnlockPage() {
  return <UnlockScreen />;
}
