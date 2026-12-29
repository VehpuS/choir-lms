import { createHash } from 'node:crypto';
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
  skillPath,
} from './render-markdown';
import { buildSkillsEntry, renderSkillMd } from './render-skill';

const FORMATTED_FILE_PATTERN = /\.(html|json|md)$/;
const SKILLS_ENTRY_FILE = 'agent-root/agent-skills-entry.json';

export const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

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
    [skillPath()]: renderSkillMd(access),
    'use.md': renderUseMd(access),
  };
  const formatted = async (file: string, content: string) => {
    if (!FORMATTED_FILE_PATTERN.test(file)) {
      return content;
    }

    const filepath = join(publicDirectory, file);

    return format(content, { ...(await resolveConfig(filepath)), filepath });
  };
  const files = Object.fromEntries(
    await Promise.all(
      Object.entries(rendered).map(
        async ([file, content]) =>
          [file, await formatted(file, content)] as const,
      ),
    ),
  );
  // The digest is of the file as it is served, so it comes last.
  const skillsEntry = JSON.stringify(
    buildSkillsEntry(sha256(files[skillPath()]), access),
  );

  return {
    ...files,
    [SKILLS_ENTRY_FILE]: await formatted(SKILLS_ENTRY_FILE, skillsEntry),
  };
};
