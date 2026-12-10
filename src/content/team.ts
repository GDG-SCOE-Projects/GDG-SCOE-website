import type { DomainId } from "./domains";

/**
 * Core team 2026–27, in the order the team wheel shows them:
 * organizers, then each domain with its lead first. Names as confirmed by the Tech Lead;
 * roles from the Core Team Playbook (pp. 6–11).
 *
 * Photos: a square image at public/team/<slug>.jpg (slug = name in lowercase, words joined
 * by hyphens), then add the slug to PHOTOS. Members without one show initials in their colour.
 */
export type Member = {
  slug: string;
  name: string;
  role: string;
  /** null for organizers, who sit across all domains. */
  domain: DomainId | null;
  isLead?: boolean;
  photo?: string;
};

export type GroupId = "organizers" | DomainId;
export type TeamGroup = { id: GroupId; members: Member[] };

const PHOTOS = new Set([
  "swarali-joshi", "vedant-suryawanshi", "himanshu-pandiya",
  "aryan-balikondwar", "aayush-borse", "athrav-ayachit", "onkar-ghorpade", "kalyani-jadhao", "mansi-jadhav",
  "anushka-aher", "anushka-hase", "tanishka-takawale", "bhoomika-ethiraju", "vedika-jagtap", "nayan-jadhav", "vaishnavi-khairnar",
  "samarth-paraskar", "vivek-kachave", "chinmayee-patra", "deepali-pankaj", "rohit-bhat", "sankalp-umate", "tanishka-akolkar",
  "vedant-bhavsar", "bhavesh-bhat", "shruti-bhintade", "smyan-kaushal", "ankit-pathak", "utkarsh-wable",
]);

const m = (name: string, role: string, domain: DomainId | null, isLead = false): Member => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return { slug, name, role, domain, isLead, photo: PHOTOS.has(slug) ? `/team/${slug}.jpg` : undefined };
};

export const teamGroups: TeamGroup[] = [
  {
    id: "organizers",
    members: [
      m("Swarali Joshi", "Organizer", null),
      m("Vedant Suryawanshi", "Organizer", null),
      m("Himanshu Pandiya", "Organizer", null),
    ],
  },
  {
    id: "tech",
    members: [
      m("Aryan Balikondwar", "Technical & Developers Program Lead", "tech", true),
      m("Aayush Borse", "AI/ML", "tech"),
      m("Athrav Ayachit", "AI/ML", "tech"),
      m("Onkar Ghorpade", "Cloud & DevOps", "tech"),
      m("Kalyani Jadhao", "Web/App Developer", "tech"),
      m("Mansi Jadhav", "Web/App Developer", "tech"),
    ],
  },
  {
    id: "community",
    members: [
      m("Anushka Aher", "Community & Growth Lead", "community", true),
      m("Anushka Hase", "Campus Outreach Coordinator", "community"),
      m("Tanishka Takawale", "Partnership & Sponsorship Coordinator", "community"),
      m("Bhoomika Ethiraju", "Student Engagement Coordinator", "community"),
      m("Vedika Jagtap", "Community Communications & Feedback Coordinator", "community"),
      m("Nayan Jadhav", "Sponsorship Coordinator", "community"),
      m("Vaishnavi Khairnar", "Community Coordinator", "community"),
    ],
  },
  {
    id: "events",
    members: [
      m("Samarth Paraskar", "Events & Operations Lead", "events", true),
      m("Vivek Kachave", "Logistics & Venue Coordinator", "events"),
      m("Chinmayee Patra", "Registration & Attendee Coordinator", "events"),
      m("Deepali Pankaj", "Volunteer & Team Coordination Coordinator", "events"),
      m("Rohit Bhat", "Event Production & Technical Operations", "events"),
      m("Sankalp Umate", "Event Production & Technical Operations Coordinator", "events"),
      m("Tanishka Akolkar", "Event Coordinator", "events"),
    ],
  },
  {
    id: "creative",
    members: [
      m("Vedant Bhavsar", "Creative & Media Lead", "creative", true),
      m("Bhavesh Bhat", "Creative & Media Co-Lead", "creative"),
      m("Mishika Gupta", "Graphic Designer", "creative"),
      m("Shruti Bhintade", "Graphic Designer", "creative"),
      m("Smyan Kaushal", "Photography & Videography Coordinator", "creative"),
      m("Ankit Pathak", "Content Creator", "creative"),
      m("Utkarsh Wable", "Video Editor", "creative"),
    ],
  },
];

export const everyone: Member[] = teamGroups.flatMap((g) => g.members);

export function initials(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.at(-1)?.[0] ?? "")).toUpperCase();
}
