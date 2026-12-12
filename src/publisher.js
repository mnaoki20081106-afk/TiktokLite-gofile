// Push generated static site files to the repo's gh-pages branch via the
// GitHub Git Data API, so they're served by GitHub Pages (no cold start).
// No-op if GITHUB_TOKEN is absent — admin keeps working with the local
// /sites/<id>/ preview only.

const OWNER = process.env.GH_OWNER || 'mnaoki20081106-afk';
const REPO = process.env.GH_REPO || 'TiktokLite-gofile';
const BRANCH = process.env.GH_PAGES_BRANCH || 'gh-pages';
const TOKEN = process.env.GITHUB_TOKEN || '';

export function isConfigured() {
  return !!TOKEN;
}

export function pagesUrl(id) {
  return `https://${OWNER}.github.io/${REPO}/sites/${id}/`;
}

function gh(pathUrl, opts = {}) {
  return fetch(`https://api.github.com${pathUrl}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'tiktoklite-gofile-publisher',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
  });
}

async function getRefSha(branch) {
  const r = await gh(`/repos/${OWNER}/${REPO}/git/ref/heads/${branch}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`get ref ${branch}: ${r.status} ${await r.text()}`);
  return (await r.json()).object.sha;
}

async function getDefaultBranchSha() {
  const r = await gh(`/repos/${OWNER}/${REPO}`);
  if (!r.ok) throw new Error(`get repo: ${r.status}`);
  const j = await r.json();
  return await getRefSha(j.default_branch);
}

async function ensureBranch() {
  let sha = await getRefSha(BRANCH);
  if (sha) return sha;
  const seed = await getDefaultBranchSha();
  const r = await gh(`/repos/${OWNER}/${REPO}/git/refs`, {
    method: 'POST',
    body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha: seed }),
  });
  if (!r.ok) throw new Error(`create branch: ${r.status} ${await r.text()}`);
  return seed;
}

async function commitFiles(files, message) {
  const parentSha = await ensureBranch();
  const parentCommit = await gh(`/repos/${OWNER}/${REPO}/git/commits/${parentSha}`).then((r) => r.json());
  const baseTree = parentCommit.tree.sha;

  const treeEntries = [];
  for (const f of files) {
    if (f.delete) {
      treeEntries.push({ path: f.path, mode: '100644', type: 'blob', sha: null });
      continue;
    }
    const buf = Buffer.isBuffer(f.content) ? f.content : Buffer.from(f.content, 'utf8');
    const br = await gh(`/repos/${OWNER}/${REPO}/git/blobs`, {
      method: 'POST',
      body: JSON.stringify({ content: buf.toString('base64'), encoding: 'base64' }),
    });
    if (!br.ok) throw new Error(`blob ${f.path}: ${br.status} ${await br.text()}`);
    const blob = await br.json();
    treeEntries.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  const tr = await gh(`/repos/${OWNER}/${REPO}/git/trees`, {
    method: 'POST',
    body: JSON.stringify({ base_tree: baseTree, tree: treeEntries }),
  });
  if (!tr.ok) throw new Error(`tree: ${tr.status} ${await tr.text()}`);
  const newTree = await tr.json();

  const cr = await gh(`/repos/${OWNER}/${REPO}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({ message, tree: newTree.sha, parents: [parentSha] }),
  });
  if (!cr.ok) throw new Error(`commit: ${cr.status} ${await cr.text()}`);
  const newCommit = await cr.json();

  const ur = await gh(`/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: newCommit.sha }),
  });
  if (!ur.ok) throw new Error(`update ref: ${ur.status} ${await ur.text()}`);
}

export async function publishToPages(id, html) {
  if (!isConfigured()) return { skipped: true, reason: 'GITHUB_TOKEN not set' };
  await commitFiles([{ path: `sites/${id}/index.html`, content: html }], `publish site ${id}`);
  return { url: pagesUrl(id) };
}

export async function deleteFromPages(id) {
  if (!isConfigured()) return { skipped: true };
  await commitFiles([{ path: `sites/${id}/index.html`, delete: true, content: '' }], `delete site ${id}`);
  return {};
}
