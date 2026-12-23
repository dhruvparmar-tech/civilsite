import fs from 'node:fs/promises';
import path from 'node:path';

// Local project manager, served at /admin by `npm run dev` only.
// `apply: 'serve'` keeps it out of production builds, so the live site has no admin surface.

const ROOT = process.cwd();
const DATA_FILE = path.join(ROOT, 'public/data/projects.json');
const PHOTO_DIR = path.join(ROOT, 'public/projects');
const ADMIN_PAGE = path.join(ROOT, 'tools/admin.html');
const MAX_BODY = 30 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('Upload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

// Another website open in the same browser must not be able to write to this machine
function sameOrigin(req) {
  const { origin, host } = req.headers;
  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function validProjects(data) {
  if (!data || !Array.isArray(data.projects) || !Array.isArray(data.gallery)) return false;
  return data.projects.every(
    (p) => p.id && p.name && ['upcoming', 'ongoing', 'completed'].includes(p.status) && Array.isArray(p.photos),
  );
}

export function adminPlugin() {
  return {
    name: 'project-admin',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        try {
          if (url === '/admin' || url === '/admin/') {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(await fs.readFile(ADMIN_PAGE, 'utf8'));
            return;
          }

          if (!url.startsWith('/api/')) return next();
          if (!sameOrigin(req)) return json(res, 403, { error: 'Cross-origin request refused' });

          if (url === '/api/projects' && req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            res.end(await fs.readFile(DATA_FILE, 'utf8'));
            return;
          }

          if (url === '/api/projects' && req.method === 'PUT') {
            const data = JSON.parse(await readBody(req));
            if (!validProjects(data)) return json(res, 400, { error: 'Project data is not valid' });
            await fs.writeFile(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`);
            return json(res, 200, { ok: true });
          }

          if (url === '/api/photo' && req.method === 'POST') {
            const { base, width, dataUrl } = JSON.parse(await readBody(req));
            const match = /^data:image\/webp;base64,(.+)$/.exec(dataUrl || '');
            if (!/^[a-z0-9-]+$/.test(base || '') || ![800, 1600].includes(width) || !match) {
              return json(res, 400, { error: 'Bad photo upload' });
            }
            await fs.mkdir(PHOTO_DIR, { recursive: true });
            await fs.writeFile(path.join(PHOTO_DIR, `${base}-${width}.webp`), Buffer.from(match[1], 'base64'));
            return json(res, 200, { ok: true, src: `projects/${base}` });
          }

          return json(res, 404, { error: 'Not found' });
        } catch (err) {
          return json(res, 500, { error: err.message });
        }
      });
    },
  };
}
