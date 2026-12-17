import { ROOT_DOMAIN, getGitHubEnvConfig, jsonResponse, type PagesEnv } from './_shared';

export async function onRequestGet(context: { env: PagesEnv }): Promise<Response> {
  const cfg = getGitHubEnvConfig(context.env);
  return jsonResponse({
    configured: cfg.configured,
    owner: cfg.owner,
    repo: cfg.repo,
    branch: cfg.branch,
    rootDomain: ROOT_DOMAIN,
    liveUrl: `https://${ROOT_DOMAIN}`,
    missingVars: cfg.missingVars,
  });
}
