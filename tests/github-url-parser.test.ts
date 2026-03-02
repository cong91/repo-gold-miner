import { parseGitHubRepoUrl } from '../src/services/github-url-parser.service.js';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const parsed = parseGitHubRepoUrl('https://github.com/vercel/next.js');
assert(parsed.owner === 'vercel', 'owner should be normalized to lowercase');
assert(parsed.repo === 'next.js', 'repo should be parsed');
assert(parsed.fullName === 'vercel/next.js', 'fullName mismatch');
assert(parsed.normalizedUrl === 'https://github.com/vercel/next.js', 'normalizedUrl mismatch');

const withSuffix = parseGitHubRepoUrl('https://www.github.com/FooBar/MyRepo.git?tab=readme-ov-file');
assert(withSuffix.owner === 'foobar', 'owner should be lowercase');
assert(withSuffix.repo === 'MyRepo', 'repo should strip .git suffix');
assert(withSuffix.fullName === 'foobar/MyRepo', 'fullName should preserve repo case');

let errorCaught = false;
try {
  parseGitHubRepoUrl('https://gitlab.com/foo/bar');
} catch (error) {
  errorCaught = error instanceof Error && error.message.includes('github.com');
}
assert(errorCaught, 'non-github host should throw');

console.log(JSON.stringify({ ok: true, tested: 'github-url-parser' }, null, 2));
