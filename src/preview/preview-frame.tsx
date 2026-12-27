import { Redirect, Stack, type Href } from "expo-router";
import { useState } from "react";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { confirm } from "@/shared/hooks/use-confirm";
import { useIsLive } from "@/shared/hooks/use-is-live";
import { toast } from "@/shared/hooks/use-toast";
import { AppFrame } from "@/shared/layout/app-frame";
import { FRAME_LINKS, type FrameValue, type Notice } from "@/shared/layout/frame-context";
import { navFor } from "@/shared/layout/nav";
import type { FoundGroup } from "@/shared/ui/search-results";

// The page frames with made-up people and records, for approving how they look on a PC
// and on a phone. Never part of a released app, and removed as the real screens arrive.
const at = (href: Href) => (href === "/" ? "/preview" : `/preview${String(href)}`) as Href;

const NAV = navFor({
  hasFeature: () => true,
  hasCommunity: true,
  isAdmin: true,
  waits: { rfqs: { count: 4, note: "4 waiting" }, mediscope: { count: 2, note: "2 waiting" }, kyc: { count: 5, note: "5 waiting" }, facilities: { count: 4, note: "4 waiting" } },
}).map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, href: at(item.href) })) }));

const LINKS = Object.fromEntries(
  Object.entries(FRAME_LINKS).map(([name, href]) => [name, at(href)]),
) as FrameValue["links"];

const NOTICES: Notice[] = [
  { id: "1", app: "rfq", title: "MedReach Supplies sent a quote", note: "RFQ-0241 · 5 min", isNew: true, href: at("/rfqs/record?id=RFQ-0241" as Href) },
  { id: "2", app: "donation", title: "Lakeside Pharmacy asked for 10 boxes", note: "Amoxicillin 500 mg · 40 min", isNew: true, href: at("/donations?id=DON-0031" as Href) },
  { id: "3", app: "job", title: "Your application was shortlisted", note: "Locum pharmacist · 2 h", isNew: false, href: at("/jobs" as Href) },
  { id: "4", title: "You are verified", note: "You can now quote and post · Yesterday", isNew: false, href: at("/profile" as Href) },
];

const RECORDS: FoundGroup[] = [
  {
    label: "MediScope",
    items: [{ id: "m1", app: "mediscope", title: "Insulin glargine 100 IU/ml", note: "Harbour Chemists, Tema · closes tomorrow", href: at("/mediscope" as Href) }],
  },
  {
    label: "RxRFQs",
    items: [
      { id: "r1", app: "rfq", title: "Diabetes care, monthly", note: "RFQ-0248 · has 2 insulin items", href: at("/rfqs/record?id=RFQ-0248" as Href) },
      { id: "r2", app: "rfq", title: "Diabetes and hypertension restock", note: "RFQ-0241 · yours · has 2 insulin items", href: at("/rfqs/record?id=RFQ-0241" as Href) },
    ],
  },
  {
    label: "Go to",
    items: [{ id: "g1", icon: "cash-check", title: "Check the price of insulin", note: "Price Checker", href: at("/price-checker" as Href) }],
  },
];

function findSamples(text: string): FoundGroup[] {
  const wanted = text.trim().toLowerCase();
  return RECORDS.map((group) => ({
    ...group,
    items: group.items.filter((item) => `${item.title} ${item.note}`.toLowerCase().includes(wanted)),
  })).filter((group) => group.items.length);
}

export function PreviewFrame() {
  const isLive = useIsLive();
  if (!__DEV__) return <Redirect href="/" />;
  return isLive ? <Frame /> : null;
}

function Frame() {
  const [notices, setNotices] = useState(NOTICES);
  const [text, setText] = useState("");
  const [recent, setRecent] = useState(["Amoxicillin", "Paracetamol syrup"]);
  const search = useDebounced(text, 250);
  const start: FoundGroup[] = [
    ...(recent.length
      ? [
          {
            label: "Recent",
            items: recent.map((words) => ({ id: words, icon: "history" as const, title: words, note: "Searched yesterday", onPress: () => setText(words) })),
          },
        ]
      : []),
    {
      label: "Quick actions",
      items: [
        { id: "new-rfq", icon: "plus", title: "New RxRFQ", href: at("/rfqs/new" as Href) },
        { id: "give", icon: "hand-heart-outline", title: "Give a donation", href: at("/donations" as Href) },
      ],
    },
  ];

  const value: FrameValue = {
    person: { name: "Ama Boateng", facility: "Aburi Pharmacy", color: "rgb(29, 78, 216)" },
    nav: NAV,
    unreadChats: 3,
    notices: {
      items: notices,
      newCount: notices.filter((notice) => notice.isNew).length,
      onReadAll: () => setNotices(notices.map((notice) => ({ ...notice, isNew: false }))),
    },
    search: {
      text,
      onChange: setText,
      groups: text.trim() ? findSamples(search) : start,
      isSearching: text !== search,
      otherwise: { label: "Ask on MediScope", icon: "heart-search" },
      onClearRecent: recent.length ? () => setRecent([]) : undefined,
    },
    onSignOut: async () => {
      if (await confirm({ title: "Log out?", message: "Your drafts stay on this device.", confirmLabel: "Log out" })) {
        toast.info("This is only a preview, so you are still here.");
      }
    },
    links: LINKS,
  };

  return (
    <AppFrame value={value}>
      <Stack screenOptions={{ headerShown: false }} />
    </AppFrame>
  );
}
