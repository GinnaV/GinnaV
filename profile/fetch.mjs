// Reads public GitHub data and saves it for render.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const here = new URL('./', import.meta.url);
const { username } = JSON.parse(await readFile(new URL('config.json', here)));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN found, so no data was fetched.');
  process.exit(0);
}

async function ask(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors ?? body));
  return body.data;
}

const { user } = await ask(
  `query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection {
        contributionYears
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
      repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC) {
        totalCount
        nodes {
          isFork
          stargazerCount
          languages(first: 20) { edges { size node { name } } }
        }
      }
    }
  }`,
  { login: username },
);

let commits = 0;
for (const year of user.contributionsCollection.contributionYears) {
  const data = await ask(
    `query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) { totalCommitContributions }
      }
    }`,
    { login: username, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
  );
  commits += data.user.contributionsCollection.totalCommitContributions;
}

const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const own = user.repositories.nodes.filter((repo) => !repo.isFork);
const languages = {};
for (const { size, node } of own.flatMap((repo) => repo.languages.edges)) {
  languages[node.name] = (languages[node.name] ?? 0) + size;
}

const calendar = user.contributionsCollection.contributionCalendar;
await mkdir(new URL('data/', here), { recursive: true });
await writeFile(
  new URL('data/github.json', here),
  JSON.stringify({
    commits,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: own.reduce((sum, repo) => sum + repo.stargazerCount, 0),
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount,
    languages,
    contributions: calendar.totalContributions,
    days: calendar.weeks.flatMap((week) =>
      week.contributionDays.map((day) => ({
        date: day.date,
        count: day.contributionCount,
        level: levels.indexOf(day.contributionLevel),
      })),
    ),
  }),
);
console.log('Saved profile/data/github.json');
