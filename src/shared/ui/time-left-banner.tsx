import { timeLeft } from "@/shared/utils/time-left";
import { Banner } from "./banner";

const LOOK = {
  open: { tone: "grey", icon: "clock-outline" },
  soon: { tone: "amber", icon: "clock-outline" },
  over: { tone: "red", icon: "clock-alert-outline" },
} as const;

interface TimeLeftBannerProps {
  deadline: Date | string;
  /** What to know about it, such as "4 quotes in". Replaces the days left. */
  note?: string;
  action?: { label: string; onPress: () => void };
}

export function TimeLeftBanner({ deadline, note, action }: TimeLeftBannerProps) {
  const { state, title, text } = timeLeft(deadline);
  return <Banner {...LOOK[state]} title={title} text={note ?? text} action={action} />;
}
