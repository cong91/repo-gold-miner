export interface ParsedGitHubUrl {
  owner: string;
  repo: string;
  fullName: string;
  normalizedUrl: string;
}

const GITHUB_HOSTS = new Set(['github.com', 'www.github.com']);

function cleanPath(pathname: string): string[] {
  return pathname
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.replace(/\.git$/i, ''));
}

export function parseGitHubRepoUrl(input: string): ParsedGitHubUrl {
  const raw = input.trim();
  if (!raw) throw new Error('GitHub URL is required');

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Invalid URL format');
  }

  const host = url.hostname.toLowerCase();
  if (!GITHUB_HOSTS.has(host)) {
    throw new Error('Only github.com URLs are supported');
  }

  const [ownerRaw, repoRaw] = cleanPath(url.pathname);
  if (!ownerRaw || !repoRaw) {
    throw new Error('URL must match https://github.com/<owner>/<repo>');
  }

  const owner = ownerRaw.toLowerCase();
  const repo = repoRaw;

  return {
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    normalizedUrl: `https://github.com/${owner}/${repo}`,
  };
}
