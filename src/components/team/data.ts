import { domainById, organizerRole, type DomainColor } from "@/content/domains";
import { teamGroups, type GroupId, type Member } from "@/content/team";

/** Everyone, in wheel order. Panels and prev/next step through this list (people only). */
export const roster: Member[] = teamGroups.flatMap((g) => g.members);

export function colorOf(member: Member): DomainColor | "white" {
  return member.domain ? domainById[member.domain].color : "white";
}

export function hexOf(member: Member): string {
  return member.domain ? domainById[member.domain].hex : "#ffffff";
}

export type Group = {
  id: GroupId;
  label: string;
  tagline: string;
  color: DomainColor | "white";
  hex: string;
  members: Member[];
  /** Index of the group's title tile in `wheel`. */
  wheelIndex: number;
};

/**
 * What the 3D wheel shows, in order: a title tile for each group, followed by its people
 * (lead first). Title tiles mark clear boundaries between groups as the wheel turns.
 */
export type WheelItem = { kind: "group"; group: Group } | { kind: "member"; member: Member; rosterIndex: number };

export const groups: Group[] = [];
export const wheel: WheelItem[] = [];
{
  let rosterIndex = 0;
  for (const g of teamGroups) {
    const d = g.id === "organizers" ? null : domainById[g.id];
    const group: Group = {
      id: g.id,
      label: d ? d.name : organizerRole.name,
      tagline: d ? d.tagline : organizerRole.tagline,
      color: d ? d.color : "white",
      hex: d ? d.hex : "#ffffff",
      members: g.members,
      wheelIndex: wheel.length,
    };
    groups.push(group);
    wheel.push({ kind: "group", group });
    for (const member of g.members) wheel.push({ kind: "member", member, rosterIndex: rosterIndex++ });
  }
}

/** Wheel position of a person (by roster index). */
export const wheelIndexOf = (rosterIndex: number) =>
  wheel.findIndex((w) => w.kind === "member" && w.rosterIndex === rosterIndex);
