import { PRIVACY_EMAIL, type LegalText } from "./texts";

/** Google Play asks for an address that explains this to people who don't have the app any more. */
export const DELETE_ACCOUNT: LegalText = {
  title: "Delete your RxPharmily account",
  intro: "You can do this yourself at any time, in the app or on the web.",
  sections: [
    {
      heading: "How to delete it",
      body: [
        "Sign in to RxPharmily, open Account, then Settings, then Security, and choose “Delete my account”. You are asked for your password, and the account is deleted straight away.",
        `If you can't sign in any more, write to ${PRIVACY_EMAIL} from the email address of the account.`,
      ],
    },
    {
      heading: "What is removed",
      body: [
        "Your name, photo, phone number, email address, licence number, location and the documents you sent for verification. Your posts, comments, job applications, cover letters, bookmarks, notifications and vitals. Your RxLink requests with their photos, and your questions in RxHelp. Your ads stop.",
        "A facility or organization that you run, and where nobody else is, closes with your account. If others are still there, one of them takes it over first.",
      ],
    },
    {
      heading: "What stays",
      body: [
        "Quotes, awards, donations, claims, payments and messages, because the facilities and people on the other side need them. They show “Deleted account” instead of your name.",
      ],
    },
  ],
};
