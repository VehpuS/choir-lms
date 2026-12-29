import { mapValues } from 'es-toolkit/compat';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';

import type { DriveAccess } from './content';
import {
  buildCatalog,
  buildRootCatalogEntry,
  renderRobotsBlock,
  renderSitemapXml,
} from './render-discovery';
import { updateIndexHtml } from './render-html';
import { renderPrivacyHtml } from './render-privacy-html';
import {
  renderAboutMd,
  renderAgentsMd,
  renderLibraryFileMd,
  renderLlmsTxt,
  renderPrivacyMd,
  renderUseMd,
} from './render-markdown';

const FORMATTED_FILE_PATTERN = /\.(html|json|md)$/;

/**
 * Every generated file, by its path in `public/`, formatted as the repository's
 * format check wants it. `index.html` keeps what is written by hand around the
 * generated parts, so it is read first.
 */
export const buildAgentFiles = async (
  publicDirectory: string,
  access?: DriveAccess,
): Promise<Record<string, string>> => {
  const indexHtml = readFileSync(join(publicDirectory, 'index.html'), 'utf8');
  const rendered: Record<string, string> = {
    'about.md': renderAboutMd(access),
    'agent-root/ai-catalog-entry.json': JSON.stringify(
      buildRootCatalogEntry(access),
    ),
    'agent-root/robots.txt': renderRobotsBlock(),
    'agents.md': renderAgentsMd(access),
    'ai-catalog.json': JSON.stringify(buildCatalog(access)),
    'index.html': updateIndexHtml(indexHtml, access),
    'library-file.md': renderLibraryFileMd(access),
    'llms.txt': renderLlmsTxt(access),
    'privacy.html': renderPrivacyHtml(access),
    'privacy.md': renderPrivacyMd(access),
    'sitemap.xml': renderSitemapXml(),
    'use.md': renderUseMd(access),
  };
  const files = await Promise.all(
    Object.entries(
      mapValues(rendered, async (content, file) => {
        if (!FORMATTED_FILE_PATTERN.test(file)) {
          return content;
        }

        const filepath = join(publicDirectory, file);

        return format(content, {
          ...(await resolveConfig(filepath)),
          filepath,
        });
      }),
    ).map(async ([file, content]) => [file, await content] as const),
  );

  return Object.fromEntries(files);
};
