import type { Metadata } from "next";
import { BundleBuilder } from "./components/bundle-builder";

export const metadata: Metadata = {
  title: "Build your security system",
  description:
    "Choose your cameras, plan, sensors and accessories, then review your personalized Wyze security bundle.",
};

export default function Home() {
  return <BundleBuilder />;
}
