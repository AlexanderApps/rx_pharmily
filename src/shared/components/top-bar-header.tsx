import type React from "react";
import type { Href } from "expo-router";

export interface TopBarHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  /** Pages above this one. Default: the section's landing page. */
  parents?: { label: string; href?: Href }[];
}

// Native has no top bar: see top-bar-header.web.tsx.
export const useHeaderInTopBar = (): boolean => false;

const TopBarHeader: React.FC<TopBarHeaderProps> = () => null;

export default TopBarHeader;
