import type { DomainId } from "./domains";

/**
 * Core team 2026–27, in the order the team wheel shows them:
 * organizers, then each domain with its lead first. Names as confirmed by the Tech Lead;
 * roles from the Core Team Playbook (pp. 6–11).
 *
 * Photos: a square image at public/team/<slug>.jpg or .png (slug = name in lowercase, words
 * joined by hyphens). Members without one show initials in their colour.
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

/** Slugs that have a photo. Value is the file extension in public/team. */
const PHOTOS: Record<string, "jpg" | "png"> = {
  "swarali-joshi": "jpg",
  "vedant-suryawanshi": "jpg",
  "himanshu-pandiya": "jpg",
  "aryan-balikondwar": "jpg",
  "aayush-borse": "jpg",
  "athrav-ayachit": "jpg",
  "onkar-ghorpade": "jpg",
  "kalyani-jadhao": "jpg",
  "mansi-jadhav": "jpg",
  "anushka-aher": "jpg",
  "anushka-hase": "png",
  "tanishka-takawale": "jpg",
  "bhoomika-ethiraju": "png",
  "vedika-jagtap": "jpg",
  "nayan-jadhav": "jpg",
  "vaishnavi-khairnar": "jpg",
  "samarth-paraskar": "jpg",
  "vivek-kachave": "jpg",
  "chinmayee-patra": "jpg",
  "deepali-pankaj": "jpg",
  "rohit-bhat": "jpg",
  "sankalp-umate": "jpg",
  "tanishka-akolkar": "jpg",
  "vedant-bhavsar": "jpg",
  "bhavesh-bhat": "jpg",
  "mishika-gupta": "png",
  "shruti-bhintade": "jpg",
  "smyan-kaushal": "jpg",
  "ankit-pathak": "jpg",
  "utkarsh-wable": "jpg",
};

const m = (name: string, role: string, domain: DomainId | null, isLead = false): Member => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const ext = PHOTOS[slug];
  return { slug, name, role, domain, isLead, photo: ext ? `/team/${slug}.${ext}` : undefined };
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
