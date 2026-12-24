import type React from "react";

export interface SidePanelLayoutProps {
  /** Whether the panel is showing. The caller derives this from the URL. */
  open: boolean;
  /** Called on the close button, Escape, or a click on the scrim. */
  onClose: () => void;
  /** Panel heading, also its accessible name. */
  title: string;
  subtitle?: string;
  /** Rendered under the heading, e.g. a status Badge. */
  headerAccessory?: React.ReactNode;
  /** The panel body (scrolls). */
  panel: React.ReactNode;
  /** Pinned to the bottom of the panel, e.g. the "Open" button. */
  footer?: React.ReactNode;
  /** The main content (filters + list). */
  children: React.ReactNode;
}
