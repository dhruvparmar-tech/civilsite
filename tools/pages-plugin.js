import fs from 'node:fs/promises';
import path from 'node:path';
import { SITE_URL } from '../site.config.js';
import { PAGES } from '../src/pages/content.js';
import { formatArea, formatCr, STATUS, TYPE } from '../src/ui/format.js';
import { esc, statsTag } from './seo-plugin.js';

// Turns src/pages/content.js into one plain HTML page per service, in dev and in the build.
// The pages share the home page's stylesheet and need no JavaScript.

const site = SITE_URL.trim().replace(/\/+$/, '');
const WHATSAPP = 'https://wa.me/919426454454?text=';
const file = (p) => path.join(process.cwd(), p);

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" /></svg>';
const MARK = 'M0 0h562v68H69v69H0zM1197 0H635v68h493v69h69zM0 207h69v69h416v428h-69V344H0zM1197 207h-69v69H712v428h69V344h416zM417 772h69v357h76v69H417zM780 772h-69v357h-76v69h145z';

function projectTable(page, projects) {
  const all = projects.filter((p) => p.status !== 'upcoming' && page.match(p)).sort((a, b) => (b.costCr || 0) - (a.costCr || 0));
  const rows = all.slice(0, page.limit || all.length);
  if (!rows.length) return '';
  const area = rows.some((p) => p.areaSqFt);
  return `<div class="pg-band pg-band--paper"><section class="pg">
      <h2>${esc(page.projectsTitle)}</h2>
      <table class="pg-table">
        <thead><tr><th scope="col">Project</th><th scope="col" class="pg-hide">Type</th><th scope="col">Location</th><th scope="col" class="pg-hide">Status</th>${area ? '<th scope="col" class="pg-hide">Area</th>' : ''}<th scope="col">Value</th></tr></thead>
        <tbody>${rows
          .map(
            (p) => `<tr><th scope="row">${esc(p.name)}</th><td class="pg-hide">${TYPE[p.type] || esc(p.type)}</td><td>${esc(p.location)}</td><td class="pg-hide">${STATUS[p.status]}</td>${area ? `<td class="pg-hide">${p.areaSqFt ? formatArea(p.areaSqFt) : '–'}</td>` : ''}<td>${p.costCr ? formatCr(p.costCr) : '–'}</td></tr>`,
          )
          .join('')}</tbody>
      </table>
      <p class="pg-more"><a href="../#projects">See all our projects</a></p>
    </section></div>`;
}

function render(page, projects, css, pageCss, icons) {
  const url = `${site}/${page.slug}/`;
  const [img, alt, tall] = page.image;
  const ask = WHATSAPP + encodeURIComponent(`Hello Triparimaan, I would like to discuss ${page.service.toLowerCase().replace('mundra sez', 'Mundra SEZ')}.`);
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: page.service,
        description: page.description,
        areaServed: ['Mundra', 'Kutch', 'Mundra SEZ'],
        ...(site && { url }),
        provider: { '@type': 'ProfessionalService', name: 'Triparimaan — The Design Studio', telephone: '+91 94264 54454', ...(site && { '@id': `${site}/#business`, url: `${site}/` }) },
      },
      ...(site ? [{
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
          { '@type': 'ListItem', position: 2, name: page.link, item: url },
        ],
      }] : []),
    ],
  };
  const others = page.related.map((slug) => PAGES.find((p) => p.slug === slug));
  return `<!doctype html>
<html lang="en-IN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.description)}" />
    <meta name="theme-color" content="#0d0d0e" />
    <link rel="icon" href="../favicon.svg" type="image/svg+xml" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Triparimaan" />
    <meta property="og:locale" content="en_IN" />
    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.description)}" />
    <meta property="og:image" content="${site || '..'}/img/og-cover.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
    ${site ? `<link rel="canonical" href="${url}" />\n    <meta property="og:url" content="${url}" />` : ''}
    <link rel="stylesheet" href="${css}" />
    <style>${pageCss}</style>
    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
    ${statsTag()}
  </head>
  <body>
    <header class="nav is-solid">
      <a class="nav__brand" href="../" aria-label="Triparimaan, The Design Studio — home">
        <svg class="nav__mark" viewBox="0 0 1197 1198" aria-hidden="true"><path d="${MARK}" /></svg>
        <img class="nav__word" src="../img/logo-wordmark.svg" alt="" width="150" height="33" />
      </a>
      <nav class="nav__links" aria-label="Main"><a href="../">Home</a>${MENU.map(([id, name]) => `<a href="../#${id}">${name}</a>`).join('')}</nav>
      <a class="nav__call" href="tel:+919426454454" data-umami-event="Call"><span class="nav__call-label">Call</span><span>+91 94264 54454</span></a>
    </header>
    <details class="pg-menu">
      <summary class="nav__toggle" aria-label="Menu"><span></span><span></span></summary>
      <div class="nav-sheet">
        <nav aria-label="Mobile"><a href="../"><i>00</i>Home</a>${MENU.map(([id, name], i) => `<a href="../#${id}"><i>0${i + 1}</i>${name}</a>`).join('')}</nav>
        <a class="btn btn--gold" href="tel:+919426454454" data-umami-event="Call">Call +91 94264 54454</a>
      </div>
    </details>

    <main>
      <div class="pg-top"><div class="pg">
        <p class="pg-crumb"><a class="btn btn--ghost" href="../">${ARROW}Home</a><span class="tag tag--gold">${esc(page.link)}</span></p>
        <div class="pg-top__grid">
          <div>
            <h1>${esc(page.h1[0])} <em>${esc(page.h1[1])}</em></h1>
            <div class="pg-intro">${page.intro.map((t) => `<p>${esc(t)}</p>`).join('')}</div>
            <div class="pg-actions">
              <a class="btn btn--gold" href="${ask}" target="_blank" rel="noopener" data-umami-event="WhatsApp" data-umami-event-from="${page.slug}">Ask on WhatsApp</a>
              <a class="btn btn--ghost" href="tel:+919426454454" data-umami-event="Call">Call +91 94264 54454</a>
            </div>
          </div>
          <figure class="pg-photo"><img src="../img/${img}-800.webp" srcset="../img/${img}-800.webp 800w, ../img/${img}-1600.webp ${tall ? 1037 : 1600}w" sizes="(max-width: 860px) 92vw, 44vw" alt="${esc(alt)}" /></figure>
        </div>
      </div></div>

      <div class="pg-band pg-band--paper"><section class="pg">
        <h2>${esc(page.points.title)}</h2>
        <dl class="pg-points">${page.points.items.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
      </section></div>

      <div class="pg-band pg-band--dark"><section class="pg pg-split">
        <h2>What you receive</h2>
        <ul class="pg-list">${page.receive.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </section></div>

      ${projectTable(page, projects)}

      <div class="pg-band pg-band--dark"><section class="pg pg-split">
        <h2>Common questions</h2>
        <div class="pg-faq">${page.faqs.map(([q, a], i) => `<details${i ? '' : ' open'}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
      </section></div>

      <div class="pg-band pg-band--paper"><section class="pg pg-end">
        <h2>Talk to us before you finalise the site.</h2>
        <p>Er. Rikesh Parmar, 01, Aarti Avenue, Harsha Nagar, Baroi Road, Mundra 370421</p>
        <div class="pg-actions">
          <a class="btn btn--gold" href="${ask}" target="_blank" rel="noopener" data-umami-event="WhatsApp" data-umami-event-from="${page.slug}">Start on WhatsApp</a>
          <a class="btn btn--ink" href="../">See the full website ${ARROW}</a>
        </div>
        <div><b>Related services</b><div class="pg-related">${others.map((p) => `<a href="../${p.slug}/">${esc(p.link)}</a>`).join('')}</div></div>
      </section></div>
    </main>

    ${footer('../')}

    <nav class="dock is-on" aria-label="Contact">
      <a href="tel:+919426454454" data-umami-event="Call">${icons.phone}Call</a>
      <a class="dock__wa" href="${ask}" target="_blank" rel="noopener" data-umami-event="WhatsApp" data-umami-event-from="${page.slug}">${icons.whatsapp}WhatsApp</a>
      <a href="../#enquiry">${icons.note}Enquire</a>
    </nav>
    <script>
      // The menu bar turns light over paper sections, as on the main site. Without this it just stays dark.
      (function () {
        var nav = document.querySelector('.nav');
        var papers = document.querySelectorAll('.pg-band--paper');
        function tint() {
          var y = nav.offsetTop + nav.offsetHeight / 2;
          var light = [].some.call(papers, function (p) {
            var b = p.getBoundingClientRect();
            return b.top <= y && b.bottom > y;
          });
          nav.classList.toggle('is-light', light);
          document.documentElement.classList.toggle('on-paper', light);
        }
        addEventListener('scroll', tint, { passive: true });
        addEventListener('resize', tint);
        document.querySelector('.pg-menu').addEventListener('toggle', function (e) {
          nav.classList.toggle('is-open', e.target.open);
        });
        tint();
      })();
    </script>
  </body>
</html>
`;
}

// The main site's menu, in the same words and order as index.html
const MENU = [['projects', 'Projects'], ['map', 'Map'], ['services', 'Services'], ['studio', 'Studio'], ['team', 'Team'], ['why', 'Why us'], ['contact', 'Contact']];
const SECTIONS = [['projects', 'Projects'], ['map', 'Project map'], ['services', 'Services'], ['studio', 'Studio'], ['team', 'Team'], ['why', 'Why us'], ['contact', 'Contact']];
const sectionLinks = (root) => SECTIONS.map(([id, name]) => `<a href="${root === './' ? '' : root}#${id}">${name}</a>`).join('');

function footer(root) {
  const home = root === './' ? '#top' : root;
  return `<footer class="footer">
      <div class="footer__about">
        <a class="footer__brand" href="${home}" aria-label="Triparimaan, The Design Studio — ${root === './' ? 'back to top' : 'home'}"><svg viewBox="0 0 1197 1198" aria-hidden="true"><path d="${MARK}" /></svg><img src="${root}img/logo-wordmark.svg" alt="" width="200" height="44" loading="lazy" /></a>
        <p>Civil engineering consultancy for Kutch and Mundra SEZ, from first survey to final handover, since 2008.</p>
      </div>
      <address class="footer__contact">
        <b>Contact</b>
        <a class="footer__phone" href="tel:+919426454454" data-umami-event="Call">+91 94264 54454</a>
        <a href="mailto:rikesh.1304@gmail.com">rikesh.1304@gmail.com</a>
        <span>01, Aarti Avenue, Harsha Nagar, Baroi Road, Mundra 370421</span>
      </address>
      <nav class="footer__links" aria-label="Sections"><b>Explore</b>${sectionLinks(root)}</nav>
      <nav class="footer__links" aria-label="Services in detail"><b>Services</b>${PAGES.map((p) => `<a href="${root}${p.slug}/">${esc(p.link)}</a>`).join('')}</nav>
      <p class="footer__small"><span>© <span id="year">${new Date().getFullYear()}</span> Triparimaan. All rights reserved.</span> <span class="footer__coords">22.842575° N, 69.733414° E</span></p>
    </footer>`;
}

function serviceLinks(root, className) {
  return `<nav class="${className}" aria-label="Services in detail">${PAGES.map((p) => `<a href="${root}${p.slug}/">${esc(p.link)}</a>`).join('')}</nav>`;
}

const readData = async () => JSON.parse(await fs.readFile(file('public/data/projects.json'), 'utf8')).projects;
// The same icons as the main site, taken from the symbols in index.html
async function readIcons() {
  const home = await fs.readFile(file('index.html'), 'utf8');
  const icon = (id) => {
    const [, box, art] = home.match(new RegExp(`<symbol id="i-${id}" viewBox="([^"]+)">([\\s\\S]*?)</symbol>`));
    return `<svg viewBox="${box}" aria-hidden="true">${art.trim()}</svg>`;
  };
  return { phone: icon('phone'), whatsapp: icon('whatsapp'), note: icon('note') };
}
const readCss = () => fs.readFile(file('src/pages/page.css'), 'utf8');

export function pagesPlugin() {
  return {
    name: 'service-pages',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const slug = (req.url || '').split('?')[0].replace(/^\/|\/$/g, '');
        const page = PAGES.find((p) => p.slug === slug);
        if (!page) return next();
        try {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(render(page, await readData(), '/src/styles/main.css', await readCss(), await readIcons()));
        } catch (err) {
          next(err);
        }
      });
    },
    transformIndexHtml(html) {
      return html
        .replace('<!-- service-links -->', () => serviceLinks('./', 'morelinks'))
        .replace('<!-- footer -->', () => footer('./'));
    },
    async generateBundle(_, bundle) {
      const home = String(bundle['index.html']?.source || '');
      const css = home.match(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"/)?.[1];
      if (!css) throw new Error('Service pages: could not find the stylesheet in index.html');
      const projects = await readData();
      const pageCss = await readCss();
      const icons = await readIcons();
      PAGES.forEach((page) =>
        this.emitFile({ type: 'asset', fileName: `${page.slug}/index.html`, source: render(page, projects, `../${css}`, pageCss, icons) }),
      );
    },
  };
}
