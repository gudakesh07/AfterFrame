const name = "Afterframe";

export const brand = {
  name,
  wordmark: `${name.toLowerCase()}.`,
  studio: `${name} Studio`,
  tagline: "Beyond the screenshot.",
  creatorUrl: "https://x.com/Gudakesh_07",
  githubUrl: "https://github.com/gudakesh07/",
} as const;

function configuredUrl(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export const sponsorshipLinks = {
  githubSponsors:
    configuredUrl(process.env.NEXT_PUBLIC_GITHUB_SPONSORS_URL) ??
    "https://github.com/sponsors/gudakesh07",
  buyMeACoffee:
    configuredUrl(process.env.NEXT_PUBLIC_BUY_ME_A_COFFEE_URL) ??
    "https://buymeacoffee.com/gudakesh07",
} as const;
