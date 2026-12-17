import {
  ROOT_DOMAIN,
  fetchPublishedRegistry,
  getGitHubEnvConfig,
  jsonResponse,
  type PagesEnv,
} from './_shared';

export async function onRequestGet(context: { env: PagesEnv }): Promise<Response> {
  const cfg = getGitHubEnvConfig(context.env);
  if (!cfg.configured) {
    return jsonResponse({
      configured: false,
      rootDomain: ROOT_DOMAIN,
      sites: [],
    });
  }

  try {
    const sites = await fetchPublishedRegistry(cfg);
    return jsonResponse({
      configured: true,
      rootDomain: ROOT_DOMAIN,
      sites,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error consultando GitHub.';
    return jsonResponse(
      {
        configured: true,
        rootDomain: ROOT_DOMAIN,
        sites: [],
        error: `No pudimos leer el registro de subdominios en GitHub (${message}).`,
      },
      502
    );
  }
}
