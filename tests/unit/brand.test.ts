import { describe, expect, it } from "vitest";
import { brand, sponsorshipLinks } from "../../lib/brand";

describe("Afterframe branding", () => {
  it("uses the product name in the Studio title", () => {
    expect(brand.name).toBe("Afterframe");
    expect(brand.studio).toBe(`${brand.name} Studio`);
    expect(sponsorshipLinks.githubSponsors).toBe("https://github.com/sponsors/gudakesh07");
    expect(sponsorshipLinks.buyMeACoffee).toBe("https://buymeacoffee.com/gudakesh07");
  });
});
