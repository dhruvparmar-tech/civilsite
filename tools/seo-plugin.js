import fs from 'node:fs/promises';
import path from 'node:path';
import { SITE_URL, STATS_ID } from '../site.config.js';
import { PAGES } from '../src/pages/content.js';
import { formatArea, formatCr, STATUS, TYPE } from '../src/ui/format.js';

// Writes the project list into the page itself, so search engines and visitors without
// JavaScript can read it, and adds everything that depends on the site's address.

const DATA_FILE = path.join(process.cwd(), 'public/data/projects.json');
const site = SITE_URL.trim().replace(/\/+$/, '');

// Cookie-free counter. `data-domains` keeps your own previews out of the numbers.
export const statsTag = () =>
  STATS_ID.trim()
    ? `<script defer src="https://cloud.umami.is/script.js" data-website-id="${esc(STATS_ID.trim())}"${site ? ` data-domains="${new URL(site).host}"` : ''}></script>`
    : '';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function projectList(projects) {
  return ['upcoming', 'ongoing', 'completed']
    .map((status) => {
      const group = projects.filter((p) => p.status === status);
      if (!group.length) return '';
      const rows = group.map((p) => {
        const facts = [
          [TYPE[p.type] || p.type, p.location].filter(Boolean).join(', '),
          p.areaSqFt && formatArea(p.areaSqFt),
          p.costCr && formatCr(p.costCr),
        ];
        return `<li><b>${esc(p.name)}</b> ${esc(facts.filter(Boolean).join(' · '))}</li>`;
      });
      return `<h3>${STATUS[status]} projects</h3><ul>${rows.join('')}</ul>`;
    })
    .join('');
}

export function seoPlugin() {
  return {
    name: 'seo',
    configResolved(config) {
      if (!site) {
        if (config.command === 'build') config.logger.warn('\nSITE_URL is empty in site.config.js: no sitemap, canonical address or share image address was written.\n');
      } else if (!/^https?:\/\/[^/]+/.test(site)) {
        throw new Error('SITE_URL in site.config.js must start with https://');
      }
    },
    async transformIndexHtml(html) {
      const { projects } = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
      const slot = '<!-- project-list -->';
      if (!html.includes(slot)) throw new Error(`index.html is missing ${slot}`);
      let out = html.replace(slot, () => `<div class="wall__list">${projectList(projects)}</div>`);
      if (statsTag()) out = out.replace('</head>', () => `  ${statsTag()}\n  </head>`);
      if (site) {
        out = out
          .replace('content="./img/og-cover.jpg"', () => `content="${site}/img/og-cover.jpg"`)
          .replace('"@type": "ProfessionalService",', (m) => `${m}
        "@id": "${site}/#business",
        "url": "${site}/",
        "image": "${site}/img/og-cover.jpg",
        "logo": "${site}/img/logo-wordmark.svg",`)
          .replace('</head>', () => `  <link rel="canonical" href="${site}/" />\n    <meta property="og:url" content="${site}/" />\n  </head>`);
      }
      return out;
    },
    generateBundle() {
      if (!site) return;
      const today = new Date().toISOString().slice(0, 10);
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...PAGES.map((p) => `${p.slug}/`)].map((p) => `  <url><loc>${site}/${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`,
      });
    },
    // After public/ has been copied, so this is the robots.txt that ships
    async writeBundle({ dir }) {
      if (site) await fs.appendFile(path.join(dir, 'robots.txt'), `\nSitemap: ${site}/sitemap.xml\n`);
    },
  };
}
