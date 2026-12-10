/** Where people join and follow the chapter. */
export const community = {
  whatsappUrl: "https://chat.whatsapp.com/LDQshr8AOh2HWbIWwjjJj9",
  discordUrl: "https://discord.gg/gXqV2ZJvK",
  instagramUrl: "https://www.instagram.com/gdgoc.scoe/",
  instagramHandle: "@gdgoc.scoe",
  linkedinUrl: "https://www.linkedin.com/company/gdg-scoe/",
} as const;

export const socials = [
  { name: "WhatsApp", href: community.whatsappUrl },
  { name: "Discord", href: community.discordUrl },
  { name: "Instagram", href: community.instagramUrl },
  { name: "LinkedIn", href: community.linkedinUrl },
] as const;
