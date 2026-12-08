import { BLOB_EMOTE_CREDITS_URL, BLOB_EMOTE_LICENSE_URL } from "@/lib/chat-emotes";

type PolicySection = { title: string; text: string; links?: { label: string; href: string }[] };

export const privacyPolicies: Record<string, { title: string; sections: PolicySection[] }> = {
  "/privacy": {
    title: "Privacy Policy",
    sections: [
      { title: "Account and profile", text: "HiRotoli uses your sign-in provider's account ID and name to identify your account. When supplied, the provider may also send your email address and profile photo URL. We use your birth date to determine your eligibility and age group. Other members can see your birthday only if you share it, and then only the day and month." },
      { title: "Messages, Thoughts, and Home", text: "Guests can read eligible public chat rooms. Toli rooms are limited by membership. DMs are visible to eligible conversation participants. Public Thoughts are available to signed-in members. Connections-only Thoughts are available to the author and accepted connections, subject to blocks. Home voice uses LiveKit to deliver audio to room participants. Your browser controls microphone access." },
      { title: "Message reactions", text: "We associate channel reactions with your account so you can remove your reactions. People who can read a message can see reaction totals for that message." },
      { title: "Activity and profile visits", text: "We process posts, messages, interactions, connections, session details such as IP address and browser information, and activity needed to operate the service and show relevant content. If you turn on sharing for profile visits, the member whose profile you open can see your name in their recent visits. Turning it off removes your shared visits. The list shows up to 50 recent visitors from the last 30 days." },
      { title: "Safety and service providers", text: "Reports and related evidence may be reviewed by authorized staff to investigate abuse and enforce our rules. Sign-in, voice, hosting, and error reporting services may process information to provide their functions. People who can see content you share can copy it." },
      { title: "Managing your information", text: "Your data & policies links to your profile and privacy choices and offers a download of your profile and settings. People who can see content may keep copies. Availability and retention vary by record type and account or safety circumstances." },
    ],
  },
  "/terms": {
    title: "Terms of Service",
    sections: [
      { title: "Participation", text: "Use your own account, give accurate eligibility information, and keep your sign-in secure. Access to rooms, messaging, and voice depends on the audience and permissions shown in HiRotoli." },
      { title: "Your content", text: "You keep ownership of what you create. By posting, you allow HiRotoli to store, deliver, and display what you share to its intended audience and to review or remove content when necessary to operate the service and enforce its rules." },
      { title: "Third-party artwork", text: "The bundled Blob Emoji artwork is available under the Apache License, Version 2.0. The artwork credits identify its authors and source.", links: [
        { label: "Artwork credits", href: BLOB_EMOTE_CREDITS_URL },
        { label: "Apache License, Version 2.0", href: BLOB_EMOTE_LICENSE_URL },
      ] },
      { title: "Rules and access", text: "Follow the Community Guidelines. HiRotoli may restrict access or remove content in response to abuse. Blocking a person changes future contact and access in supported features. Other participants may already have seen or copied content." },
    ],
  },
  "/community-guidelines": {
    title: "Community Guidelines",
    sections: [
      { title: "Respect other people", text: "Avoid harassment, threats, hateful conduct, and unwanted contact. Do not share private information or intimate material without permission. Sexual exploitation, grooming, and abuse are prohibited." },
      { title: "Keep the community trustworthy", text: "Do not impersonate others, scam, spam, or share malicious links. These rules apply to messages, reactions, profiles, Thoughts, rooms, and voice." },
      { title: "Reports and moderation", text: "Use Report on the relevant person or content where available. Block someone to limit future contact. Moderation may include removing content, limiting participation, or suspending accounts." },
    ],
  },
  "/cookies": {
    title: "Cookies and browser storage",
    sections: [
      { title: "Staying signed in", text: "HiRotoli uses a refresh cookie to renew your session. Signing out clears the cookie. Clearing it from your browser means you may need to sign in again." },
      { title: "Remembering your preferences", text: "Your browser stores theme and sidebar preferences locally so the interface can restore them when you reopen HiRotoli. You can clear these through your browser's site settings." },
    ],
  },
};
