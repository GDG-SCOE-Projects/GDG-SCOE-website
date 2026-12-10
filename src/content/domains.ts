/**
 * The four domains. Each owns one Google colour, used everywhere that domain appears.
 * Source: playbook pp. 7–11.
 */
export type DomainId = "tech" | "events" | "community" | "creative";
export type DomainColor = "blue" | "red" | "yellow" | "green";

export type Domain = {
  id: DomainId;
  name: string;
  tagline: string;
  color: DomainColor;
  hex: string;
  owns: string[];
  inEveryEvent: string;
};

export const domains: Domain[] = [
  {
    id: "tech",
    name: "Technical & Innovation",
    tagline: "Learning, building and developer resources",
    color: "blue",
    hex: "#4285f4",
    owns: ["Learning tracks and study groups", "Workshops, hands-on labs and live demos", "Curated developer resources"],
    inEveryEvent: "Defines the session content, learning outcomes and lab material.",
  },
  {
    id: "events",
    name: "Events & Operations",
    tagline: "From plan to a smooth event day",
    color: "red",
    hex: "#ea4335",
    owns: ["Event timelines and run-sheets", "Venue, logistics and technical production", "Registrations and the attendee experience"],
    inEveryEvent: "Owns the timeline, venue, registrations and everything on the ground.",
  },
  {
    id: "community",
    name: "Community & Growth",
    tagline: "Reach, engagement and partnerships",
    color: "yellow",
    hex: "#fbbc04",
    owns: ["Campus outreach and student engagement", "Community communication and feedback", "Partnerships and sponsorship"],
    inEveryEvent: "Brings the right people into the room and closes the loop with feedback.",
  },
  {
    id: "creative",
    name: "Creative & Media",
    tagline: "How the community looks, sounds and is remembered",
    color: "green",
    hex: "#34a853",
    owns: ["Branding and graphic design", "Content and social media", "Photography, video and recaps"],
    inEveryEvent: "Creates the visuals before, covers the day during, and publishes the recap after.",
  },
];

export const domainById = Object.fromEntries(domains.map((d) => [d.id, d])) as Record<DomainId, Domain>;

/** Organizers sit above the domains: overall direction, approvals and coordination (p. 6). */
export const organizerRole = {
  name: "Organizers",
  tagline: "Direction, approvals and institutional coordination",
  owns: ["Chapter direction and priorities", "Final approval of events and public posts", "Faculty, college and venue coordination"],
};
