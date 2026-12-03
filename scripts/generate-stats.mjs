const username = "ALI2ALHMWI";
const token = process.env.GITHUB_TOKEN;

async function github(path) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

const repositories = await github(
  `/users/${username}/repos?per_page=100&type=owner`
);

const ownedRepos = repositories.filter(
  (repo) => !repo.fork && !repo.archived
);

const languageTotals = new Map();

for (const repo of ownedRepos) {
  const languages = await github(
    `/repos/${username}/${repo.name}/languages`
  );

  for (const [language, bytes] of Object.entries(languages)) {
    languageTotals.set(
      language,
      (languageTotals.get(language) || 0) + bytes
    );
  }
}

const stars = ownedRepos.reduce(
  (total, repo) => total + repo.stargazers_count,
  0
);
const forks = ownedRepos.reduce(
  (total, repo) => total + repo.forks_count,
  0
);

const languages = [...languageTotals.entries()].sort(
  (a, b) => b[1] - a[1]
);
const totalBytes = languages.reduce(
  (total, [, bytes]) => total + bytes,
  0
);
const topLanguages = languages.slice(0, 6);
const updatedAt = new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC";

const colors = ["#9d4edd", "#3b82f6", "#22c55e", "#f59e0b", "#ec4899", "#06b6d4"];

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  })[char]);
}

function createStatsSvg() {
  const cards = [
    { label: "PUBLIC REPOSITORIES", value: ownedRepos.length },
    { label: "TOTAL STARS", value: stars },
    { label: "TOTAL FORKS", value: forks },
  ];

  const cardMarkup = cards.map((card, index) => {
    const x = 34 + index * 292;
    return `
      <g>
        <rect x="${x}" y="66" width="266" height="112" rx="12"
          fill="#ffffff" fill-opacity=".045" stroke="#ffffff" stroke-opacity=".10"/>
        <text x="${x + 22}" y="111" fill="#d8b4fe"
          font-family="Segoe UI,Arial,sans-serif" font-size="35" font-weight="700">${card.value}</text>
        <text x="${x + 22}" y="145" fill="#c4b5d8"
          font-family="Segoe UI,Arial,sans-serif" font-size="13" letter-spacing="1">${card.label}</text>
      </g>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="230" viewBox="0 0 900 230" role="img" aria-labelledby="title desc">
<title id="title">${username} GitHub statistics</title>
<desc id="desc">Public repositories, stars and forks, updated ${escapeXml(updatedAt)}</desc>
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop stop-color="#171321"/><stop offset="1" stop-color="#211936"/>
  </linearGradient>
</defs>
<rect x="1" y="1" width="898" height="228" rx="18" fill="url(#bg)" stroke="#514568" stroke-width="2"/>
<text x="34" y="42" fill="#ffffff" font-family="Segoe UI,Arial,sans-serif" font-size="21" font-weight="700">GitHub Overview</text>
${cardMarkup}
<text x="34" y="207" fill="#9388a8" font-family="Segoe UI,Arial,sans-serif" font-size="11">
  Based on public, non-fork, non-archived repositories · Updated ${escapeXml(updatedAt)}
</text>
</svg>`;
}

function createLanguagesSvg() {
  const barX = 34;
  const barY = 78;
  const barWidth = 832;
  let cursor = barX;

  const segments = topLanguages.map(([name, bytes], index) => {
    const segmentWidth = totalBytes ? (bytes / totalBytes) * barWidth : 0;
    const rect = `<rect x="${cursor.toFixed(2)}" y="${barY}" width="${segmentWidth.toFixed(2)}" height="14" fill="${colors[index % colors.length]}"/>`;
    cursor += segmentWidth;
    return rect;
  }).join("");

  const legend = topLanguages.map(([name, bytes], index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = 38 + column * 280;
    const y = 132 + row * 38;
    const percentage = totalBytes
      ? ((bytes / totalBytes) * 100).toFixed(1)
      : "0.0";

    return `
      <circle cx="${x}" cy="${y - 5}" r="5" fill="${colors[index % colors.length]}"/>
      <text x="${x + 14}" y="${y}" fill="#f3eaff"
        font-family="Segoe UI,Arial,sans-serif" font-size="14">${escapeXml(name)}</text>
      <text x="${x + 235}" y="${y}" text-anchor="end" fill="#b9adc9"
        font-family="Segoe UI,Arial,sans-serif" font-size="13">${percentage}%</text>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="230" viewBox="0 0 900 230" role="img" aria-labelledby="title desc">
<title id="title">${username} most used languages</title>
<desc id="desc">Language distribution calculated from GitHub repository byte counts.</desc>
<rect x="1" y="1" width="898" height="228" rx="18" fill="#171321" stroke="#514568" stroke-width="2"/>
<text x="34" y="43" fill="#ffffff" font-family="Segoe UI,Arial,sans-serif" font-size="21" font-weight="700">Top Languages</text>
<defs><clipPath id="barClip"><rect x="${barX}" y="${barY}" width="${barWidth}" height="14" rx="7"/></clipPath></defs>
<rect x="${barX}" y="${barY}" width="${barWidth}" height="14" rx="7" fill="#393044"/>
<g clip-path="url(#barClip)">${segments}</g>
${legend || '<text x="38" y="135" fill="#b9adc9" font-family="Segoe UI,Arial,sans-serif" font-size="14">No language data found yet.</text>'}
<text x="34" y="211" fill="#9388a8" font-family="Segoe UI,Arial,sans-serif" font-size="11">
  Based on source-code bytes across public, non-fork repositories
</text>
</svg>`;
}

const { mkdir, writeFile } = await import("node:fs/promises");
await mkdir("assets", { recursive: true });
await writeFile("assets/github-stats.svg", createStatsSvg());
await writeFile("assets/top-languages.svg", createLanguagesSvg());

console.log(
  `Generated profile cards: ${ownedRepos.length} repositories, ${stars} stars, ${forks} forks.`
);
