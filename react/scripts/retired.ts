// Retired issues are ones we've deleted in the admin. They keep a read-only page
// at the same /issue/<slug>/ url they had when they were live.

export interface RetiredIssue {
  id: number;
  name: string;
  reason: string;
  slug: string;
  hidden?: boolean; // has a page, but isn't in the archives list
  createdAt: string;
  deletedAt: string;
}

// Two issues can share a slug, but only one can have the page: a live issue
// first, then whichever was retired last.
export const retiredIssuesToPublish = (
  retired: RetiredIssue[],
  live: { slug: string }[]
): RetiredIssue[] => {
  const taken = new Set(live.map((issue) => issue.slug));

  return [...retired]
    .sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt))
    .filter((issue) => {
      if (taken.has(issue.slug)) {
        console.log(`skipping retired issue ${issue.id}, ${issue.slug} already has a page`);
        return false;
      }
      taken.add(issue.slug);
      return true;
    });
};

// JSON strings are valid YAML, so this handles quotes and backslashes in names
export const retiredContent = (issue: RetiredIssue): string => {
  return `---
title: ${JSON.stringify(issue.name)}
date: ${issue.createdAt}
retired: ${issue.deletedAt}
issueId: ${issue.id}
hidden: ${issue.hidden ? "true" : "false"}
---
${issue.reason}
`;
};
