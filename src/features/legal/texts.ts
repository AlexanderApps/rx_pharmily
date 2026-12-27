// The wording of the previous app, unchanged. The parts in [brackets] still have to be
// filled in by the owner before the app is released.
export interface LegalText {
  title: string;
  intro: string;
  sections: { heading: string; body: string[] }[];
}

const COMPANY_NAME = "[Company Legal Name]";
const JURISDICTION = "[Governing Jurisdiction, e.g. Republic of Ghana]";
const EFFECTIVE_DATE = "[Effective Date]";

const TERMS_EMAIL = "[legal@rxpharmily.com]";

export const TERMS: LegalText = {
  title: "Terms of Use",
  intro: `In force from ${EFFECTIVE_DATE}.`,
  sections: [
    {
      heading: "1. Agreement to Terms",
      body: [
        `This End User License Agreement ("Agreement") is a binding agreement between you ("User", "you") and ${COMPANY_NAME} ("we", "us", "our"), the operator of RxPharmily (the "App"). By creating an account, accessing, or using the App, you agree to be bound by this Agreement. If you do not agree, do not use the App.`,
        "RxPharmily is a marketplace and networking platform for licensed pharmacists, pharmacies, hospitals, and related organizations. It is not itself a pharmacy, a medical provider, or a party to any transaction, donation, or professional relationship formed between Users through the App.",
      ],
    },
    {
      heading: "2. License Grant",
      body: [
        `Subject to your compliance with this Agreement, we grant you a limited, non-exclusive, non-transferable, revocable license to access and use the App for its intended purpose. This license does not include any right to: resell or commercially exploit the App itself; copy, modify, reverse-engineer, or create derivative works of the App's software, design, or content; remove or alter any proprietary notices; or use automated means (scraping, bots) to access the App without our prior written consent.`,
        "All rights not expressly granted to you are reserved by us.",
      ],
    },
    {
      heading: "3. Proprietary Rights",
      body: [
        `The App, including its software, design, trademarks (including "RxPharmily" and associated logos), and all content we provide (excluding User Content, defined below), is the proprietary property of ${COMPANY_NAME} and its licensors, protected by intellectual property laws. Nothing in this Agreement transfers ownership of any such property to you.`,
      ],
    },
    {
      heading: "4. Eligibility and Account Registration",
      body: [
        "The App is intended for licensed pharmacy professionals, pharmacies, hospitals, and related organizations. You represent that any professional credentials, licenses, or organizational affiliations you provide are accurate and that you are legally permitted to hold the role you register under.",
        "You are responsible for maintaining the confidentiality of your account credentials and for all activity under your account. Notify us immediately of any unauthorized use.",
        "Certain profile fields become locked to direct editing once verified, and changes to them go through an admin-reviewed request instead — this protects the integrity of verified information relied on by other Users.",
      ],
    },
    {
      heading: "5. User Content and Conduct",
      body: [
        'You retain ownership of content you submit through the App — posts, RxRFQs, MediScope requests, donation listings, job postings, messages, and similar ("User Content"). By submitting User Content, you grant us a worldwide, non-exclusive, royalty-free license to host, display, and distribute it within the App for the purpose of operating the service.',
        "You are solely responsible for your User Content and represent that you have the right to submit it, and that it does not violate any law or third party's rights.",
        "You agree not to: post false, misleading, or fraudulent listings or credentials; harass, defraud, or abuse other Users; upload malicious code; attempt to circumvent the App's security, verification, or moderation mechanisms; or use the App for any purpose that violates applicable pharmaceutical, healthcare, or trade regulations in your jurisdiction.",
      ],
    },
    {
      heading: "6. Moderation, Suspension, and Termination",
      body: [
        "We reserve the right, at our sole discretion, to review, remove, or restrict access to any User Content, listing, or account that we believe violates this Agreement, applicable law, or poses a risk to other Users — with or without prior notice. Where practical, a removed listing or restricted account will show the reason for that action to the affected User.",
        "We may suspend or terminate your account for violations of this Agreement, fraudulent or unsafe conduct, or at our discretion for the protection of the platform and its Users. You may stop using the App and request account closure at any time by contacting us.",
      ],
    },
    {
      heading: "7. Marketplace, Donation, and Professional Interactions",
      body: [
        "The App facilitates connections between Users — quotations, donations, job postings, consultations — but is not a party to any resulting transaction, agreement, or professional relationship. We do not guarantee the accuracy of any listing, the fitness or licensure of any User, or the successful completion of any exchange.",
        "You are solely responsible for verifying the counterparties you deal with through the App and for complying with all applicable procurement, donation, employment, and healthcare regulations governing your transactions.",
        'Nothing in the App constitutes medical advice. Content under features such as "Ask Your Pharmacist" or "Consult" reflects the views of the individual professional responding and does not replace independent clinical judgment or a direct provider relationship.',
      ],
    },
    {
      heading: "8. Privacy",
      body: [
        "Our collection and use of your personal information is described in our separate Privacy Policy. By using the App, you consent to that collection and use as described there.",
      ],
    },
    {
      heading: "9. Disclaimers",
      body: [
        'THE APP IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. WE DO NOT WARRANT THAT THE APP WILL BE UNINTERRUPTED, ERROR-FREE, OR SECURE, OR THAT ANY LISTING, USER, OR CONTENT ON THE APP IS ACCURATE OR RELIABLE.',
      ],
    },
    {
      heading: "10. Limitation of Liability",
      body: [
        `TO THE MAXIMUM EXTENT PERMITTED BY LAW, ${COMPANY_NAME} SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, DATA, GOODWILL, OR BUSINESS ARISING FROM YOUR USE OF OR INABILITY TO USE THE APP, OR FROM ANY TRANSACTION OR INTERACTION WITH ANOTHER USER, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES. OUR TOTAL LIABILITY FOR ANY CLAIM ARISING FROM THIS AGREEMENT SHALL NOT EXCEED THE GREATER OF THE AMOUNT YOU PAID US IN THE TWELVE MONTHS PRECEDING THE CLAIM, OR [NOMINAL AMOUNT].`,
      ],
    },
    {
      heading: "11. Indemnification",
      body: [
        `You agree to indemnify and hold harmless ${COMPANY_NAME}, its officers, employees, and agents from any claims, damages, or expenses (including reasonable legal fees) arising from your use of the App, your User Content, or your violation of this Agreement or any third party's rights.`,
      ],
    },
    {
      heading: "12. Changes to This Agreement",
      body: [
        "We may update this Agreement from time to time. Material changes will be notified through the App. Continued use of the App after a change takes effect constitutes acceptance of the revised Agreement.",
      ],
    },
    {
      heading: "13. Governing Law",
      body: [
        `This Agreement is governed by the laws of ${JURISDICTION}, without regard to conflict of law principles. Any dispute arising from this Agreement shall be subject to the exclusive jurisdiction of the courts of that jurisdiction.`,
      ],
    },
    {
      heading: "14. Contact",
      body: [
        `Questions about this Agreement can be sent to ${TERMS_EMAIL}, or through Report a Bug within the App.`,
      ],
    },
  ],
};

export const PRIVACY_EMAIL = "[privacy@rxpharmily.com]";

export const PRIVACY: LegalText = {
  title: "Privacy Policy",
  intro: `In force from ${EFFECTIVE_DATE}.`,
  sections: [
    {
      heading: "1. Overview",
      body: [
        `This Privacy Policy explains how ${COMPANY_NAME} ("we", "us", "our") collects, uses, and shares information in connection with RxPharmily (the "App"). It should be read alongside our Terms of Use (EULA).`,
        "This policy is built around one core principle: your private, non-public account information is not shared with other Users or third parties. What is shared is the same professional and facility information that's already public within the App as part of its normal function — for example, a facility's name and location appearing on a listing you posted, or being given to someone whose product search you fulfilled through RxLink. Sections 3 and 4 below explain exactly where that line sits.",
      ],
    },
    {
      heading: "2. Information We Collect",
      body: [
        "Account information: your name, email, phone number, professional role or title, and the facility or organization you're affiliated with.",
        "Verification information: KYC documents and license details submitted for facility or organization verification, and phone verification codes.",
        "Content you provide: posts, comments, RxRFQs, MediScope requests, donation listings, job postings, messages, RxLink requests, and any other content you submit through the App.",
        "Usage and device information: how you interact with the App, general region for visibility and matching features (e.g. showing you RFQs relevant to your area), device type, and similar technical data.",
      ],
    },
    {
      heading: "3. How We Use Information",
      body: [
        "To operate the App: creating and managing your account, verifying facilities and organizations, matching RxRFQs, MediScope requests, donations, and jobs to relevant Users, and facilitating RxLink searches.",
        "To communicate with you: notifications, responses to support requests, and updates about your account or activity.",
        "To maintain safety and trust: content and account moderation, fraud prevention, and investigating reports.",
        "For data analysis: we analyze aggregated request and usage data — for example, patterns in what's being requested, donated, or searched for — to understand how the platform is used and to inform product and policy decisions. This analysis works with de-identified or aggregated data; it is not used to extract or share any individual's private information (see Section 4).",
      ],
    },
    {
      heading: "4. What We Share — and What We Don't",
      body: [
        "We do not share your private, non-public account information — things like your raw contact details, KYC documents, private messages, or account activity — with other Users or any third party, except where you've taken an action that inherently shares it (for example, sending a chat message to another User) or where required by law.",
        'Public professional and facility information is different: it is shown to other Users as the normal, intended function of the App, the same way it would be if you listed it on any professional directory or marketplace. This includes a facility or organization\'s name, location, verified status, and the content of listings you\'ve chosen to publish (an RxRFQ, a donation, a job posting, and so on).',
        'RxLink is a concrete example of this: when you submit an RxLink request for a medication or product, an admin may check which facilities have it available and inform you of that facility\'s name and location so you can follow up. That facility isn\'t having private information disclosed about it — its name and location are the same public information it already put on the platform, being used for the application\'s normal purpose of connecting supply and demand. No facility\'s private account details, financials, or non-public records are shared in this process.',
        "We may share information with service providers who help us operate the App (such as hosting and phone verification providers), bound by confidentiality obligations, and where required to comply with law, regulation, or legal process.",
      ],
    },
    {
      heading: "5. Data Retention",
      body: [
        "We retain your information for as long as your account is active and as needed to provide the App's features, comply with legal obligations, resolve disputes, and enforce our agreements. Content moderation and account moderation records are retained as an audit trail of admin actions.",
      ],
    },
    {
      heading: "6. Your Choices and Rights",
      body: [
        "You can review and, for most fields, edit your profile information directly. Once a facility or organization profile is verified, changes to its key details go through a reviewed update request instead, to protect the integrity of information other Users rely on.",
        "You can control what an RxRFQ or MediScope request's visibility is scoped to (region, facility type, or specific facilities) when you create it.",
        `To request access to, correction of, or deletion of your personal information beyond what's available directly in the App, contact us at ${PRIVACY_EMAIL} or through Report a Bug.`,
      ],
    },
    {
      heading: "7. Data Security",
      body: [
        "We use reasonable technical and organizational measures to protect your information, including access controls and encryption in transit. No method of transmission or storage is completely secure, and we cannot guarantee absolute security.",
      ],
    },
    {
      heading: "8. Children's Privacy",
      body: [
        "The App is intended for licensed pharmacy professionals and organizations, and is not directed at children. We do not knowingly collect personal information from anyone under the age of 18.",
      ],
    },
    {
      heading: "9. Changes to This Policy",
      body: [
        "We may update this Privacy Policy from time to time. Material changes will be notified through the App. Continued use of the App after a change takes effect constitutes acceptance of the revised policy.",
      ],
    },
    {
      heading: "10. Governing Law",
      body: [
        `This policy is governed by the laws of ${JURISDICTION}, consistent with the governing law provision in our Terms of Use.`,
      ],
    },
    {
      heading: "11. Contact",
      body: [
        `Questions about this policy, or requests regarding your personal information, can be sent to ${PRIVACY_EMAIL}, or through Report a Bug within the App.`,
      ],
    },
  ],
};
