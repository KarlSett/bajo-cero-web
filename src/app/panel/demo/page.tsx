import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "../loading";
import VistaDemo from "./vista-demo";

export const metadata: Metadata = { title: "Panel de demostración", robots: { index: false, follow: false } };

export default function PanelDemo() {
  return (
    <Suspense fallback={<Loading />}>
      <VistaDemo />
    </Suspense>
  );
}
