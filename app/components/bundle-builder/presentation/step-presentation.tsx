import { Camera, Grid3X3, Radio, Shield } from "lucide-react";
import type { ReactNode } from "react";

import type { StepId } from "../../../lib/types";

export const stepTitles: Readonly<Record<StepId, string>> = {
  cameras: "Choose your cameras",
  plan: "Choose your plan",
  sensors: "Choose your sensors",
  "extra-protection": "Add extra protection",
};

export const stepIcons: Readonly<Record<StepId, ReactNode>> = {
  cameras: <Camera aria-hidden="true" />,
  plan: <Shield aria-hidden="true" />,
  sensors: <Radio aria-hidden="true" />,
  "extra-protection": <Grid3X3 aria-hidden="true" />,
};
