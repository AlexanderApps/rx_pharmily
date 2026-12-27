import type { IconName } from "@/shared/ui/icon";

export interface Topic {
  id: string;
  label: string;
  icon: IconName;
  /** One step or fact each. */
  lines: string[];
}

/** How each part of the app works. Change it together with the part it is about. */
export const GUIDE: Topic[] = [
  {
    id: "start",
    label: "Getting started",
    icon: "home-outline",
    lines: [
      "Fill in your profile and confirm your phone number under Account.",
      "Send your documents under Verification. An admin checks them, usually within 1 to 2 business days. The marketplace opens for you after that.",
      "Join the facility you work for, or add it. The owner of a facility decides who joins.",
    ],
  },
  {
    id: "rfqs",
    label: "RxRFQs",
    icon: "file-document-outline",
    lines: [
      "Post an RxRFQ when you want prices from suppliers. List what you need, say until when they can answer, and choose who can see it.",
      "Suppliers send a quote with their price for each medicine. You get a notification for every quote.",
      "Compare the quotes side by side and award the one you want. The others are told that it went to someone else.",
      "To sell, open a request in the market and choose Send quote. A price list under Settings fills in your prices.",
    ],
  },
  {
    id: "mediscope",
    label: "MediScope",
    icon: "heart-search",
    lines: [
      "Post a search when you need one product now, such as for a patient who is waiting.",
      "Facilities that have it answer with how much they have, what it costs and where to get it.",
      "Mark it as found when you have it, so that nobody goes on answering.",
    ],
  },
  {
    id: "donations",
    label: "Donations",
    icon: "hand-heart-outline",
    lines: [
      "Give away what your facility won't use in time. List each product with how many there are and when it expires.",
      "To get something, open a donation and choose what you need and how many. The donor says yes or no, and you get a notification.",
      "Agree in RxChat on when to collect it.",
    ],
  },
  {
    id: "jobs",
    label: "RxJobs",
    icon: "briefcase-outline",
    lines: [
      "Look for a job, and apply with a letter. Under My applications you see how it goes.",
      "Post a job for your facility or organization. You go through the people who apply and tell them where they stand.",
      "Letters that you use often can be kept under Settings.",
    ],
  },
  {
    id: "ads",
    label: "RxAds",
    icon: "bullhorn-outline",
    lines: [
      "Show a product or a service to everyone here. Write the ad and add photos or a video.",
      "Pay with mobile money and use the reference that you see, so that we can find your payment.",
      "An admin looks at every ad before it goes live. One that isn't approved can be corrected and sent again.",
    ],
  },
  {
    id: "chat",
    label: "RxChat",
    icon: "chat-outline",
    lines: [
      "Write to a person or a facility. Everyone at a facility can read and answer what is sent to it.",
      "You can add photos, a video, or a request, donation or job, so that both know what it is about.",
      "Only the people in a chat can read it.",
    ],
  },
  {
    id: "facilities",
    label: "Facilities",
    icon: "domain",
    lines: [
      "A pharmacy, hospital, clinic or wholesaler has one page here, with its people, licence and hours.",
      "After it is verified, important details such as the name and licence are changed by asking an admin. That keeps them true for everyone.",
      "Does it belong to someone else now? Ask for the ownership on its page, with a document that shows it.",
    ],
  },
  {
    id: "verification",
    label: "Verification",
    icon: "shield-check-outline",
    lines: [
      "It shows others that you are who you say you are.",
      "Send a photo of your licence or ID under Verification. Only you and the admins can open it.",
      "You get a notification when it is checked. If something wasn't accepted, you see why and can send it again.",
    ],
  },
];

const has = (text: string, wanted: string) => text.toLowerCase().includes(wanted);

/** Every word has to be in it somewhere. */
export function fits(texts: string[], search: string): boolean {
  const all = texts.join(" ");
  return search
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => has(all, word));
}
