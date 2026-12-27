import fetch from "node-fetch";
import fs from "fs";
import fsExtra from "fs-extra";
import stateNameFromAbbr from "../src/utils/stateNames";
import { RetiredIssue, retiredContent, retiredIssuesToPublish } from "./retired";

// yarn run ts-node -O '{"module": "commonjs"}' scripts/build-content.ts

interface Issue {
  id: number;
  name: string;
  reason: string;
  script: string;
  slug: string;
  createdAt: string;
  contactAreas: string[];
  outcomeModels: Outcome[];
  categories: Category[];
  meta: string;
  active: boolean;
  hidden: boolean;
}

interface Category {
  name: string;
}

interface Outcome {
  label: string;
  status: string;
}

interface PublishedIssues {
  issues: Issue[];
  stateIssues: Record<string, Issue[]>;
}

// point this at a local api to build the site from it
const API_URL = process.env.FIVECALLS_API_URL || "https://api.5calls.org/v1";

const buildContent = async () => {
  const contentDirectory = `${__dirname}/../../content/issue/`;
  fsExtra.emptyDirSync(contentDirectory);
  const doneDirectory = `${__dirname}/../../content/done/`;
  fsExtra.emptyDirSync(doneDirectory);
  const stateContentBaseDirectory = `${__dirname}/../../content/state/`;
  fsExtra.emptyDirSync(stateContentBaseDirectory);

  const retiredDirectory = `${__dirname}/../../content/retired/`;
  fsExtra.emptyDirSync(retiredDirectory);

  fetch(`${API_URL}/issuesForPublishing`)
    .then((res) => res.json())
    .then(async (data) => {
      const published = data as PublishedIssues;
      console.log(`building content for ${published.issues.length} issues`);
      published.issues.forEach((issue, index) => {
        fs.writeFileSync(`${contentDirectory}${issue.slug}.md`, postContentFromIssue(issue, index));
        fs.writeFileSync(`${doneDirectory}${issue.slug}.md`, doneContentFromIssue(issue));
      });

      const retired = retiredIssuesToPublish(await fetchRetiredIssues(), published.issues);
      console.log(`building content for ${retired.length} retired issues`);
      // the pages are published under /issue/, so there's no /retired/ page to list them
      fs.writeFileSync(`${retiredDirectory}_index.md`, "---\nbuild:\n  render: never\n  list: never\n---\n");
      retired.forEach((issue) => {
        fs.writeFileSync(`${retiredDirectory}${issue.slug}.md`, retiredContent(issue));
      });

      console.log("building content for state issues:");
      Object.keys(published.stateIssues).forEach((state) => {
        const stateIssues = published.stateIssues[state];
        const stateName = stateNameFromAbbr(state);
        console.log(`${state}: ${stateIssues.length} issues`);
        
        // Create the state directory if it doesn't exist
        const stateDirectory = `${stateContentBaseDirectory}${stateName.toLowerCase().replace(/\s+/g, '-')}/`;
        fsExtra.ensureDirSync(stateDirectory);
        
        // Create the _index.md file for the state
        const stateIndexContent = `---
title: "${stateName}"
---
Issues specific to ${stateName} that aren't included in our main priority list.
`;
        fs.writeFileSync(`${stateDirectory}_index.md`, stateIndexContent);
        
        stateIssues.forEach((issue, index) => {
          fs.writeFileSync(`${stateDirectory}${issue.slug}.md`, postContentFromStateIssue(issue, index));
          
          // Create done directory for each issue: state/texas/sample-texas-issue/done/
          const issueDirectory = `${stateDirectory}${issue.slug}/`;
          fsExtra.ensureDirSync(issueDirectory);
          const issueDoneDirectory = `${issueDirectory}done/`;
          fsExtra.ensureDirSync(issueDoneDirectory);
          fs.writeFileSync(`${issueDoneDirectory}index.md`, doneContentFromStateIssue(issue));
        });
      });
    })
    .catch((error) => {
      console.error(`couldn't fetch issues: ${error}`);
      throw new Error("error getting issues");
    });
};

const fetchRetiredIssues = async (): Promise<RetiredIssue[]> => {
  const response = await fetch(`${API_URL}/issues/retired`);
  if (!response.ok) {
    // fail the build, publishing without these would take their pages down
    throw new Error(`got status ${response.status} for retired issues`);
  }
  return (await response.json()) as RetiredIssue[];
};

const postContentFromIssue = (issue: Issue, index: number): string => {
  return `---
title: "${escapeQuotes(issue.name)}"
date: ${issue.createdAt}
issueId: ${issue.id}
script: |
${multilineScript(issue.script)}
${contactAreaYAML(issue)}
${outcomesYAML(issue)}
${categoriesYAML(issue)}
active: ${issue.active ? "true" : "false"}
hidden: ${issue.hidden ? "true" : "false"}
order: ${index}
---
${issue.reason}
`;
};

const postContentFromStateIssue = (issue: Issue, index: number): string => {
  return `---
title: "${escapeQuotes(issue.name)}"
date: ${issue.createdAt}
issueId: ${issue.id}
script: |
${multilineScript(issue.script)}
${contactAreaYAML(issue)}
${outcomesYAML(issue)}
${categoriesYAML(issue)}
requiredState: "${issue.meta}"
active: ${issue.active ? "true" : "false"}
hidden: ${issue.hidden ? "true" : "false"}
order: ${index}
---
${issue.reason}
`;
};

const doneContentFromIssue = (issue: Issue): string => {
  return `---
title: "${escapeQuotes(issue.name)}"
date: ${issue.createdAt}
issueId: ${issue.id}
---
`;
};

const doneContentFromStateIssue = (issue: Issue): string => {
  return `---
title: "${escapeQuotes(issue.name)}"
date: ${issue.createdAt}
issueId: ${issue.id}
requiredState: "${issue.meta}"
layout: "state-done"
---
`;
};

const escapeQuotes = (text: string): string => {
  return text.replace(/"/g, '\\"');
};

const multilineScript = (text: string): string => {
  // multiline strings
  return text.replace(/^/gm, "  ");
};

const contactAreaYAML = (issue: Issue): string => {
  let contactAreasText = ``;

  if (issue.contactAreas.length > 0) {
    contactAreasText = `contactAreas:`;
    for (const contact of issue.contactAreas) {
      contactAreasText += `\r  - ${contact}`;
    }
  }

  return contactAreasText;
};

const outcomesYAML = (issue: Issue): string => {
  let outcomesText = ``;

  if (issue.outcomeModels.length > 0) {
    outcomesText = `outcomes:`;
    for (const outcome of issue.outcomeModels) {
      outcomesText += `\r  - ${outcome.label}`;
    }
  }

  return outcomesText;
};

const categoriesYAML = (issue: Issue): string => {
  let categoriesText = ``;

  if (issue.categories.length > 0) {
    categoriesText = `categories:`;
    for (const category of issue.categories) {
      categoriesText += `\r  - "${escapeQuotes(category.name)}"`;
    }
  }

  return categoriesText;
};

buildContent();
