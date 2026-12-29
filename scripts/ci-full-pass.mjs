#!/usr/bin/env node
// Has a verify.yml run already passed every check on this exact file tree? Then the push that merges it need not
// run them again (deploy.yml releases such a tree too, "CI once"). Prints `full_pass=<run url>` for $GITHUB_OUTPUT,
// empty when there is no such run or the lookup failed: then everything runs.
//
//   GH_TOKEN=... REPO=owner/name node scripts/ci-full-pass.mjs <tree>
//
// The evidence is the artifact `fully-verified-tree-<tree>`. ci-summary writes it only when every suite was chosen
// and passed; a pull request that needed fewer suites writes `verified-tree-<tree>` alone, which is not enough here.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ARTIFACT = 'fully-verified-tree-'

export async function fullPass(get, repo, tree) {
  if (!/^[0-9a-f]{40}$/.test(tree || '')) throw new Error(`not a tree: ${tree}`)
  const { artifacts = [] } = await get(`/actions/artifacts?name=${ARTIFACT}${tree}&per_page=30`)
  for (const artifact of artifacts) {
    if (artifact.expired || artifact.name !== ARTIFACT + tree || !artifact.workflow_run?.id) continue
    const run = await get(`/actions/runs/${artifact.workflow_run.id}`)
    if (run.status === 'completed' && run.conclusion === 'success' && run.path === '.github/workflows/verify.yml'
      && run.head_repository?.full_name === repo) return run.html_url
  }
  return ''
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = process.env.REPO
  const get = async route => {
    const response = await fetch(`https://api.github.com/repos/${repo}${route}`, {
      headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${route}`)
    return response.json()
  }
  let url = ''
  try { url = await fullPass(get, repo, process.argv[2]) } catch (error) { console.error(`::warning::full-pass lookup failed (${error.message}): every check runs`) }
  console.log(`full_pass=${url}`)
}
