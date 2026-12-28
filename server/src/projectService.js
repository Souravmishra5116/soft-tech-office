import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { ensureWorkspaceDir, getEnvConfig } from './config.js';
import { broadcast } from './wsHub.js';

const execFileAsync = promisify(execFile);

const IGNORE_DIRS = new Set([
  'node_modules',
  '.git',
  '.svn',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '__pycache__',
  '.venv',
  'venv',
  'target',
  '.dart_tool',
  '.idea',
  '.vscode',
]);

const ANSI_REGEX = /\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g;

export function stripAnsi(str = '') {
  return String(str).replace(ANSI_REGEX, '');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

// Running processes & static servers keyed by projectId
const runningProjects = new Map();

function makeProjectId(name) {
  return encodeURIComponent(name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-'));
}

export function resolveSafeProjectPath(projectPath, relPath = '') {
  const base = path.resolve(projectPath);
  const target = path.resolve(base, relPath || '.');
  if (!target.startsWith(base)) {
    throw new Error('Path traversal outside project directory is blocked');
  }
  return target;
}

function detectProjectVcs(dir) {
  if (fs.existsSync(path.join(dir, '.git'))) return 'git';
  if (fs.existsSync(path.join(dir, '.svn'))) return 'svn';
  return 'local';
}

function detectStack(dir) {
  const stacks = [];
  if (fs.existsSync(path.join(dir, 'package.json'))) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      if (deps.next) stacks.push('Next.js');
      else if (deps.react) stacks.push('React');
      else if (deps.vue) stacks.push('Vue');
      else if (deps.express) stacks.push('Express');
      else stacks.push('Node.js');
      if (deps.three || deps['@react-three/fiber']) stacks.push('Three.js');
    } catch {
      stacks.push('Node.js');
    }
  }
  if (fs.existsSync(path.join(dir, 'requirements.txt')) || fs.existsSync(path.join(dir, 'main.py')) || fs.existsSync(path.join(dir, 'app.py'))) {
    stacks.push('Python');
  }
  if (fs.existsSync(path.join(dir, 'pubspec.yaml'))) stacks.push('Flutter');
  if (fs.existsSync(path.join(dir, 'go.mod'))) stacks.push('Go');
  if (fs.existsSync(path.join(dir, 'Cargo.toml'))) stacks.push('Rust');
  if (stacks.length === 0 && fs.existsSync(path.join(dir, 'index.html'))) {
    stacks.push('HTML/CSS/JS');
  }
  if (stacks.length === 0) stacks.push('General');
  return stacks;
}

async function execGit(cwd, args) {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd,
    windowsHide: true,
    maxBuffer: 4 * 1024 * 1024,
  });
  return { stdout: stripAnsi(stdout), stderr: stripAnsi(stderr) };
}

async function getGitQuickInfo(dir) {
  try {
    const branchRes = await execGit(dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    const statusRes = await execGit(dir, ['status', '--porcelain']);
    const lines = statusRes.stdout.trim() ? statusRes.stdout.trim().split(/\r?\n/) : [];
    let remote = '';
    try {
      const remoteRes = await execGit(dir, ['remote', 'get-url', 'origin']);
      remote = remoteRes.stdout.trim();
    } catch {
      remote = '';
    }
    return {
      branch: branchRes.stdout.trim() || 'HEAD',
      dirtyCount: lines.length,
      remote,
    };
  } catch {
    return { branch: '', dirtyCount: 0, remote: '' };
  }
}

export async function listProjects() {
  const workspaceDir = ensureWorkspaceDir();
  if (!fs.existsSync(workspaceDir)) return { workspaceDir, projects: [] };

  const entries = fs.readdirSync(workspaceDir, { withFileTypes: true });
  const projects = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const fullPath = path.join(workspaceDir, entry.name);
    let stat;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      continue;
    }
    const id = makeProjectId(entry.name);
    const vcs = detectProjectVcs(fullPath);
    const stack = detectStack(fullPath);
    const git = vcs === 'git' ? await getGitQuickInfo(fullPath) : null;
    const runtime = runningProjects.get(id);

    projects.push({
      id,
      name: entry.name,
      path: fullPath,
      vcs,
      stack,
      git,
      updatedAt: stat.mtimeMs,
      running: Boolean(runtime && runtime.status === 'running'),
      runStatus: runtime?.status || 'stopped',
      urls: runtime?.urls || [],
    });
  }

  projects.sort((a, b) => b.updatedAt - a.updatedAt);
  return { workspaceDir, projects };
}

export async function getProjectById(idOrName) {
  const { projects } = await listProjects();
  const decoded = decodeURIComponent(String(idOrName || '')).toLowerCase();
  return (
    projects.find((p) => p.id.toLowerCase() === decoded) ||
    projects.find((p) => encodeURIComponent(p.id).toLowerCase() === String(idOrName).toLowerCase()) ||
    projects.find((p) => p.name.toLowerCase() === decoded) ||
    projects.find((p) => p.name.toLowerCase().includes(decoded)) ||
    null
  );
}

export function buildFileTree(dirPath, maxDepth = 4, currentDepth = 0, rootPath = dirPath) {
  if (currentDepth >= maxDepth || !fs.existsSync(dirPath)) return [];
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }

  const dirs = [];
  const files = [];
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dirPath, entry.name);
    const rel = path.relative(rootPath, full).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      dirs.push({
        name: entry.name,
        path: rel,
        type: 'dir',
        children: buildFileTree(full, maxDepth, currentDepth + 1, rootPath),
      });
    } else if (entry.isFile()) {
      let size = 0;
      try {
        size = fs.statSync(full).size;
      } catch {
        size = 0;
      }
      files.push({ name: entry.name, path: rel, type: 'file', size });
    }
  }
  dirs.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));
  return [...dirs, ...files];
}

export function listFlatFiles(projectPath, maxFiles = 150) {
  const results = [];
  function walk(dir) {
    if (results.length >= maxFiles) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles) return;
      if (IGNORE_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        results.push(path.relative(projectPath, full).replace(/\\/g, '/'));
      }
    }
  }
  walk(projectPath);
  return results;
}

export function readProjectFile(projectPath, relPath) {
  const target = resolveSafeProjectPath(projectPath, relPath);
  if (!fs.existsSync(target)) throw new Error(`File not found: ${relPath}`);
  const stat = fs.statSync(target);
  if (stat.isDirectory()) throw new Error(`Path is a directory: ${relPath}`);
  if (stat.size > 512 * 1024) {
    return fs.readFileSync(target, 'utf8').slice(0, 200000) + '\n... [truncated]';
  }
  return fs.readFileSync(target, 'utf8');
}

export function writeProjectFile(projectPath, relPath, content) {
  const target = resolveSafeProjectPath(projectPath, relPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, String(content ?? ''), 'utf8');
  return { path: relPath, bytes: Buffer.byteLength(String(content ?? ''), 'utf8') };
}

export function editProjectFile(projectPath, relPath, search, replace) {
  const target = resolveSafeProjectPath(projectPath, relPath);
  if (!fs.existsSync(target)) throw new Error(`File not found: ${relPath}`);
  const raw = fs.readFileSync(target, 'utf8');
  if (!raw.includes(search)) {
    throw new Error(`Target snippet not found in ${relPath}`);
  }
  const updated = raw.replace(search, replace);
  fs.writeFileSync(target, updated, 'utf8');
  return { path: relPath, updated: true };
}

export async function createProject({ name, template = 'static', initGit = false }) {
  const workspaceDir = ensureWorkspaceDir();
  const cleanName = String(name || '')
    .trim()
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '-');
  if (!cleanName) throw new Error('Project name is required');
  const fullPath = path.join(workspaceDir, cleanName);
  if (fs.existsSync(fullPath)) throw new Error(`Project "${cleanName}" already exists`);

  fs.mkdirSync(fullPath, { recursive: true });

  if (template === 'node') {
    fs.writeFileSync(
      path.join(fullPath, 'package.json'),
      JSON.stringify(
        {
          name: cleanName.toLowerCase(),
          version: '1.0.0',
          type: 'module',
          scripts: { start: 'node index.js', dev: 'node index.js' },
        },
        null,
        2
      )
    );
    fs.writeFileSync(
      path.join(fullPath, 'index.js'),
      `import http from 'node:http';\nconst PORT = process.env.PORT || 4000;\nconst server = http.createServer((req, res) => {\n  res.writeHead(200, { 'Content-Type': 'application/json' });\n  res.end(JSON.stringify({ app: '${cleanName}', status: 'ok', time: new Date().toISOString() }));\n});\nserver.listen(PORT, () => console.log('Server running at http://localhost:' + PORT));\n`
    );
  } else {
    fs.writeFileSync(
      path.join(fullPath, 'index.html'),
      `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${cleanName}</title>\n  <link rel="stylesheet" href="style.css" />\n</head>\n<body>\n  <main class="card">\n    <span class="badge">Soft-Tech Project</span>\n    <h1>${cleanName}</h1>\n    <p>Created inside the Soft-Tech Virtual 3D Software Office.</p>\n    <button id="btn">Click me</button>\n    <p id="out"></p>\n  </main>\n  <script src="app.js"></script>\n</body>\n</html>\n`
    );
    fs.writeFileSync(
      path.join(fullPath, 'style.css'),
      `body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f1f5f9;color:#0f172a}.card{background:#fff;padding:2.5rem;border-radius:1rem;box-shadow:0 16px 40px rgba(15,23,42,.08);text-align:center;max-width:440px}.badge{display:inline-block;padding:.25rem .75rem;border-radius:999px;background:#dbeafe;color:#1d4ed8;font-size:.75rem;font-weight:600}button{margin-top:1rem;padding:.7rem 1.4rem;border:0;border-radius:.6rem;background:#2563eb;color:#fff;font-weight:600;cursor:pointer}button:hover{background:#1d4ed8}\n`
    );
    fs.writeFileSync(
      path.join(fullPath, 'app.js'),
      `let clicks = 0;\ndocument.getElementById('btn').addEventListener('click', () => {\n  clicks++;\n  document.getElementById('out').textContent = 'Clicked ' + clicks + ' time(s)!';\n});\n`
    );
  }
  fs.writeFileSync(path.join(fullPath, 'README.md'), `# ${cleanName}\n\nCreated with Soft-Tech Virtual 3D Software Office.\n`);

  if (initGit) {
    try {
      await execGit(fullPath, ['init']);
    } catch {
      // Git might not be configured
    }
  }

  return getProjectById(cleanName);
}

export function deleteProject(projectPath) {
  const workspaceDir = path.resolve(ensureWorkspaceDir());
  const target = path.resolve(projectPath);
  if (!target.startsWith(workspaceDir) || target === workspaceDir) {
    throw new Error('Refusing to delete outside workspace directory');
  }
  if (!fs.existsSync(target)) throw new Error('Project directory not found');
  fs.rmSync(target, { recursive: true, force: true });
  return { deleted: true, path: target };
}

export async function openProjectFolder(projectPath) {
  if (!fs.existsSync(projectPath)) throw new Error('Folder not found');
  if (process.platform === 'win32') {
    spawn('explorer.exe', [projectPath], { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'darwin') {
    spawn('open', [projectPath], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [projectPath], { detached: true, stdio: 'ignore' }).unref();
  }
  return { opened: true, path: projectPath };
}

// ---------- Git Operations ----------
const GIT_SEP = '\x1f';
const GIT_REC = '\x1e';

function assertSafeGitRef(name, label = 'branch name') {
  const v = String(name || '').trim();
  if (!v || !/^[A-Za-z0-9._/@-]+$/.test(v) || v.startsWith('-') || v.includes('..')) {
    throw new Error(`Invalid ${label}`);
  }
  return v;
}

export async function getGitOverview(projectPath) {
  if (!fs.existsSync(path.join(projectPath, '.git'))) {
    return {
      isGit: false,
      branch: '',
      upstream: '',
      ahead: 0,
      behind: 0,
      remote: '',
      remotes: [],
      staged: [],
      unstaged: [],
      branches: [],
      commits: [],
      stashes: [],
      tags: [],
      diff: '',
      status: [],
    };
  }

  try {
    const info = await getGitQuickInfo(projectPath);

    // Upstream & ahead/behind
    let upstream = '';
    let ahead = 0;
    let behind = 0;
    try {
      const upRes = await execGit(projectPath, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
      upstream = upRes.stdout.trim();
      const abRes = await execGit(projectPath, ['rev-list', '--left-right', '--count', `HEAD...@{u}`]);
      const parts = abRes.stdout.trim().split(/\s+/);
      if (parts.length === 2) {
        ahead = Number(parts[0]) || 0;
        behind = Number(parts[1]) || 0;
      }
    } catch {
      // No upstream configured
    }

    // Porcelain status parsed into staged & unstaged
    const statusRes = await execGit(projectPath, ['status', '--porcelain=v1', '-uall']);
    const rawLines = statusRes.stdout ? statusRes.stdout.split(/\r?\n/).filter((l) => l.length > 0) : [];
    const staged = [];
    const unstaged = [];

    for (const line of rawLines) {
      const x = line[0];
      const y = line[1];
      let filePath = line.slice(3).trim();
      if (filePath.includes(' -> ')) {
        filePath = filePath.split(' -> ').pop().trim();
      }
      if (filePath.startsWith('"') && filePath.endsWith('"')) {
        filePath = filePath.slice(1, -1);
      }

      if (x === '?' && y === '?') {
        unstaged.push({ path: filePath, code: 'U', label: 'Untracked', untracked: true });
      } else {
        if (x !== ' ' && x !== '?') {
          const map = { M: 'Modified', A: 'Added', D: 'Deleted', R: 'Renamed', C: 'Copied' };
          staged.push({ path: filePath, code: x, label: map[x] || x });
        }
        if (y !== ' ' && y !== '?') {
          const map = { M: 'Modified', D: 'Deleted', A: 'Added' };
          unstaged.push({ path: filePath, code: y, label: map[y] || y, untracked: false });
        }
      }
    }

    // Branches (local + remote)
    let branches = [];
    try {
      const bRes = await execGit(projectPath, [
        'for-each-ref',
        `--format=%(HEAD)${GIT_SEP}%(refname:short)${GIT_SEP}%(refname)${GIT_SEP}%(objectname:short)${GIT_SEP}%(contents:subject)${GIT_SEP}%(committerdate:relative)`,
        'refs/heads',
        'refs/remotes',
      ]);
      branches = bRes.stdout
        .split(/\r?\n/)
        .filter(Boolean)
        .map((row) => {
          const [head, name, fullRef, shortHash, lastCommit, relativeDate] = row.split(GIT_SEP);
          return {
            current: head.trim() === '*',
            name: (name || '').trim(),
            fullRef: (fullRef || '').trim(),
            isRemote: (fullRef || '').startsWith('refs/remotes/'),
            shortHash: (shortHash || '').trim(),
            lastCommit: (lastCommit || '').trim(),
            relativeDate: (relativeDate || '').trim(),
          };
        })
        .filter((b) => b.name && !b.name.endsWith('/HEAD'));
    } catch {
      branches = [];
    }

    // Commit history (last 30)
    let commits = [];
    try {
      const logRes = await execGit(projectPath, [
        'log',
        '-n',
        '30',
        `--format=%H${GIT_SEP}%h${GIT_SEP}%an${GIT_SEP}%ae${GIT_SEP}%aI${GIT_SEP}%ar${GIT_SEP}%s${GIT_SEP}%D${GIT_REC}`,
      ]);
      commits = logRes.stdout
        .split(GIT_REC)
        .map((r) => r.trim())
        .filter(Boolean)
        .map((row) => {
          const [hash, shortHash, author, email, date, relativeDate, message, refsRaw] = row.split(GIT_SEP);
          return {
            hash: hash || '',
            shortHash: shortHash || '',
            author: author || 'Unknown',
            email: email || '',
            date: date || '',
            relativeDate: relativeDate || '',
            message: message || '',
            refs: refsRaw
              ? refsRaw
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [],
          };
        });
    } catch {
      commits = [];
    }

    // Stashes
    let stashes = [];
    try {
      const stRes = await execGit(projectPath, ['stash', 'list', `--format=%gd${GIT_SEP}%gs${GIT_SEP}%ar`]);
      stashes = stRes.stdout
        .split(/\r?\n/)
        .filter(Boolean)
        .map((row) => {
          const [ref, message, relativeDate] = row.split(GIT_SEP);
          return { ref: (ref || '').trim(), message: (message || '').trim(), relativeDate: (relativeDate || '').trim() };
        });
    } catch {
      stashes = [];
    }

    // Tags
    let tags = [];
    try {
      const tRes = await execGit(projectPath, [
        'tag',
        '--sort=-creatordate',
        `--format=%(refname:short)${GIT_SEP}%(objectname:short)${GIT_SEP}%(creatordate:relative)${GIT_SEP}%(subject)`,
      ]);
      tags = tRes.stdout
        .split(/\r?\n/)
        .filter(Boolean)
        .slice(0, 30)
        .map((row) => {
          const [name, shortHash, relativeDate, subject] = row.split(GIT_SEP);
          return { name, shortHash, relativeDate, subject };
        });
    } catch {
      tags = [];
    }

    // Remotes
    let remotes = [];
    try {
      const rRes = await execGit(projectPath, ['remote', '-v']);
      const seen = new Map();
      for (const line of rRes.stdout.split(/\r?\n/).filter(Boolean)) {
        const m = line.match(/^(\S+)\s+(\S+)\s+\((\w+)\)$/);
        if (!m) continue;
        const entry = seen.get(m[1]) || { name: m[1], fetchUrl: '', pushUrl: '' };
        if (m[3] === 'fetch') entry.fetchUrl = m[2];
        if (m[3] === 'push') entry.pushUrl = m[2];
        seen.set(m[1], entry);
      }
      remotes = Array.from(seen.values());
    } catch {
      remotes = [];
    }

    // Combined diff
    const unstagedDiff = await execGit(projectPath, ['diff']);
    const stagedDiff = await execGit(projectPath, ['diff', '--cached']);
    const combined = [stagedDiff.stdout, unstagedDiff.stdout].filter(Boolean).join('\n').trim();

    return {
      isGit: true,
      branch: info.branch,
      upstream,
      ahead,
      behind,
      remote: info.remote,
      remotes,
      staged,
      unstaged,
      branches,
      commits,
      stashes,
      tags,
      diff: combined,
      status: rawLines,
    };
  } catch (err) {
    return { isGit: true, error: err.message, diff: '', status: [], staged: [], unstaged: [], branches: [], commits: [], stashes: [], tags: [], remotes: [] };
  }
}

export async function getGitDiff(projectPath) {
  return getGitOverview(projectPath);
}

export async function getGitFileDiff(projectPath, filePath, isStaged = false) {
  const safePath = resolveSafeProjectPath(projectPath, filePath);
  const rel = path.relative(projectPath, safePath);
  if (!isStaged) {
    const res = await execGit(projectPath, ['diff', '--', rel]);
    if (res.stdout.trim()) return { path: rel, staged: false, diff: res.stdout };
    // Fallback for untracked files: show preview as added lines
    if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
      const content = fs.readFileSync(safePath, 'utf8').slice(0, 12000);
      const preview = [
        `diff --git a/${rel} b/${rel}`,
        'new file mode 100644',
        `+++ b/${rel}`,
        ...content.split(/\r?\n/).map((l) => `+${l}`),
      ].join('\n');
      return { path: rel, staged: false, diff: preview, untracked: true };
    }
    return { path: rel, staged: false, diff: '' };
  }
  const res = await execGit(projectPath, ['diff', '--cached', '--', rel]);
  return { path: rel, staged: true, diff: res.stdout };
}

export async function getGitCommitDetail(projectPath, hash) {
  const h = String(hash || '').trim();
  if (!/^[0-9a-f]{4,40}$/i.test(h)) throw new Error('Invalid commit hash');
  const metaRes = await execGit(projectPath, [
    'show',
    '-s',
    `--format=%H${GIT_SEP}%h${GIT_SEP}%an${GIT_SEP}%ae${GIT_SEP}%aI${GIT_SEP}%ar${GIT_SEP}%B`,
    h,
  ]);
  const [fullHash, shortHash, author, email, date, relativeDate, body] = metaRes.stdout.split(GIT_SEP);
  const statRes = await execGit(projectPath, ['show', '--numstat', '--format=', h]);
  const files = statRes.stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [add, del, file] = line.split('\t');
      return {
        path: file || '',
        additions: add === '-' ? 0 : Number(add) || 0,
        deletions: del === '-' ? 0 : Number(del) || 0,
      };
    });
  const diffRes = await execGit(projectPath, ['show', '--format=', h]);
  const diff = diffRes.stdout.length > 80000 ? diffRes.stdout.slice(0, 80000) + '\n... (diff truncated)' : diffRes.stdout;
  return {
    hash: (fullHash || '').trim(),
    shortHash: (shortHash || '').trim(),
    author: (author || '').trim(),
    email: (email || '').trim(),
    date: (date || '').trim(),
    relativeDate: (relativeDate || '').trim(),
    message: (body || '').trim(),
    files,
    diff,
  };
}

export async function gitInit(projectPath) {
  const res = await execGit(projectPath, ['init', '-b', 'main']);
  return `${res.stdout}${res.stderr}`.trim() || 'Initialized empty Git repository.';
}

export async function gitFetch(projectPath) {
  const res = await execGit(projectPath, ['fetch', '--all', '--prune']);
  return `${res.stdout}${res.stderr}`.trim() || 'Fetched latest remote refs.';
}

export async function gitStage(projectPath, files = []) {
  if (!Array.isArray(files) || files.length === 0 || files.includes('*')) {
    await execGit(projectPath, ['add', '-A']);
    return 'Staged all changes.';
  }
  const safeFiles = files.map((f) => path.relative(projectPath, resolveSafeProjectPath(projectPath, f)));
  await execGit(projectPath, ['add', '--', ...safeFiles]);
  return `Staged ${safeFiles.length} file(s).`;
}

export async function gitUnstage(projectPath, files = []) {
  if (!Array.isArray(files) || files.length === 0 || files.includes('*')) {
    await execGit(projectPath, ['reset', 'HEAD']);
    return 'Unstaged all changes.';
  }
  const safeFiles = files.map((f) => path.relative(projectPath, resolveSafeProjectPath(projectPath, f)));
  await execGit(projectPath, ['reset', 'HEAD', '--', ...safeFiles]);
  return `Unstaged ${safeFiles.length} file(s).`;
}

export async function gitDiscardFile(projectPath, filePath, untracked = false) {
  const safe = resolveSafeProjectPath(projectPath, filePath);
  const rel = path.relative(projectPath, safe);
  if (untracked) {
    await execGit(projectPath, ['clean', '-fd', '--', rel]);
    return `Removed untracked file ${rel}.`;
  }
  await execGit(projectPath, ['checkout', '--', rel]);
  return `Discarded changes in ${rel}.`;
}

export async function gitPull(projectPath) {
  const res = await execGit(projectPath, ['pull']);
  return `${res.stdout}${res.stderr}`.trim() || 'Already up to date.';
}

export async function gitCommit(projectPath, message, options = {}) {
  const msg = String(message || 'Update from Soft-Tech Office').trim();
  const stageAll = options.stageAll !== false;
  if (stageAll) {
    await execGit(projectPath, ['add', '-A']);
  }
  const args = ['commit', '-m', msg];
  if (options.description && String(options.description).trim()) {
    args.push('-m', String(options.description).trim());
  }
  if (options.amend) {
    args.push('--amend');
  }
  try {
    const res = await execGit(projectPath, args);
    return `${res.stdout}${res.stderr}`.trim();
  } catch (err) {
    const out = stripAnsi(err.stdout || err.stderr || err.message);
    if (out.includes('nothing to commit')) return 'Nothing to commit, working tree clean.';
    throw new Error(out);
  }
}

export async function gitPush(projectPath, options = {}) {
  const args = ['push'];
  if (options.setUpstream && options.branch) {
    args.push('-u', 'origin', assertSafeGitRef(options.branch, 'branch name'));
  }
  const res = await execGit(projectPath, args);
  return `${res.stdout}${res.stderr}`.trim() || 'Pushed successfully.';
}

export async function gitCheckout(projectPath, branch) {
  const b = assertSafeGitRef(branch, 'branch name');
  const res = await execGit(projectPath, ['checkout', b]);
  return `${res.stdout}${res.stderr}`.trim() || `Switched to ${b}.`;
}

export async function gitCreateBranch(projectPath, name, checkout = true) {
  const b = assertSafeGitRef(name, 'branch name');
  const args = checkout ? ['checkout', '-b', b] : ['branch', b];
  const res = await execGit(projectPath, args);
  return `${res.stdout}${res.stderr}`.trim() || `Created branch ${b}.`;
}

export async function gitDeleteBranch(projectPath, name, force = false) {
  const b = assertSafeGitRef(name, 'branch name');
  const res = await execGit(projectPath, ['branch', force ? '-D' : '-d', b]);
  return `${res.stdout}${res.stderr}`.trim() || `Deleted branch ${b}.`;
}

export async function gitMergeBranch(projectPath, branch) {
  const b = assertSafeGitRef(branch, 'branch name');
  const res = await execGit(projectPath, ['merge', b]);
  return `${res.stdout}${res.stderr}`.trim() || `Merged ${b}.`;
}

export async function gitStashSave(projectPath, message = '') {
  const args = ['stash', 'push', '-u'];
  if (message && message.trim()) args.push('-m', message.trim());
  const res = await execGit(projectPath, args);
  return `${res.stdout}${res.stderr}`.trim() || 'Saved stash.';
}

export async function gitStashPop(projectPath, ref = 'stash@{0}') {
  const r = /^stash@\{\d+\}$/.test(ref) ? ref : 'stash@{0}';
  const res = await execGit(projectPath, ['stash', 'pop', r]);
  return `${res.stdout}${res.stderr}`.trim() || `Popped ${r}.`;
}

export async function gitStashDrop(projectPath, ref = 'stash@{0}') {
  const r = /^stash@\{\d+\}$/.test(ref) ? ref : 'stash@{0}';
  const res = await execGit(projectPath, ['stash', 'drop', r]);
  return `${res.stdout}${res.stderr}`.trim() || `Dropped ${r}.`;
}

export async function gitCreateTag(projectPath, name, message = '') {
  const t = assertSafeGitRef(name, 'tag name');
  const args = message && message.trim() ? ['tag', '-a', t, '-m', message.trim()] : ['tag', t];
  const res = await execGit(projectPath, args);
  return `${res.stdout}${res.stderr}`.trim() || `Created tag ${t}.`;
}

export async function gitClone(repoUrl, folderName = '') {
  const workspaceDir = ensureWorkspaceDir();
  const url = String(repoUrl || '').trim();
  if (!/^https?:\/\/|^git@/i.test(url)) {
    throw new Error('Please provide a valid Git repository URL');
  }
  const args = ['clone', url];
  if (folderName && folderName.trim()) {
    args.push(folderName.trim().replace(/[<>:"/\\|?*]/g, '-'));
  }
  const res = await execGit(workspaceDir, args);
  return `${res.stdout}${res.stderr}`.trim() || 'Repository cloned successfully.';
}

// ---------- Packages Inspection & Installation ----------
export function inspectPackages(projectPath) {
  const pkgJsonPath = path.join(projectPath, 'package.json');
  const reqTxtPath = path.join(projectPath, 'requirements.txt');
  const pubspecPath = path.join(projectPath, 'pubspec.yaml');
  const goModPath = path.join(projectPath, 'go.mod');
  const cargoPath = path.join(projectPath, 'Cargo.toml');

  const packages = [];
  let ecosystem = 'none';

  if (fs.existsSync(pkgJsonPath)) {
    ecosystem = 'npm';
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
      const nodeModulesDir = path.join(projectPath, 'node_modules');
      const allDeps = [
        ...Object.entries(pkg.dependencies || {}).map(([name, version]) => ({ name, version, type: 'dependency' })),
        ...Object.entries(pkg.devDependencies || {}).map(([name, version]) => ({ name, version, type: 'devDependency' })),
      ];
      for (const dep of allDeps) {
        const installedPkgPath = path.join(nodeModulesDir, dep.name, 'package.json');
        let status = 'missing';
        let installedVersion = '';
        if (fs.existsSync(installedPkgPath)) {
          try {
            const inst = JSON.parse(fs.readFileSync(installedPkgPath, 'utf8'));
            installedVersion = inst.version || '';
            const wantedClean = String(dep.version).replace(/^[\^~>=<\s]+/, '');
            if (installedVersion && wantedClean && /^\d+\.\d+/.test(wantedClean) && installedVersion !== wantedClean && String(dep.version).startsWith('=')) {
              status = 'outdated';
            } else {
              status = 'installed';
            }
          } catch {
            status = 'installed';
          }
        }
        packages.push({ ...dep, installedVersion, status, ecosystem: 'npm' });
      }
    } catch (err) {
      return { ecosystem: 'npm', packages: [], error: err.message };
    }
  } else if (fs.existsSync(reqTxtPath)) {
    ecosystem = 'pip';
    const lines = fs.readFileSync(reqTxtPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const match = line.match(/^([A-Za-z0-9_.-]+)(.*)$/);
      if (match) {
        packages.push({
          name: match[1],
          version: match[2].trim() || 'latest',
          type: 'dependency',
          installedVersion: '',
          status: 'missing',
          ecosystem: 'pip',
        });
      }
    }
  } else if (fs.existsSync(pubspecPath)) {
    ecosystem = 'flutter';
    const content = fs.readFileSync(pubspecPath, 'utf8');
    let inDeps = false;
    for (const line of content.split(/\r?\n/)) {
      if (/^(dev_)?dependencies:\s*$/.test(line)) {
        inDeps = true;
        continue;
      }
      if (/^[a-z]/.test(line)) inDeps = false;
      if (inDeps) {
        const m = line.match(/^\s{2}([a-zA-Z0-9_]+):\s*(.*)$/);
        if (m && m[1] !== 'flutter' && m[1] !== 'sdk') {
          packages.push({
            name: m[1],
            version: m[2].trim() || 'any',
            type: 'dependency',
            installedVersion: '',
            status: fs.existsSync(path.join(projectPath, '.dart_tool')) ? 'installed' : 'missing',
            ecosystem: 'flutter',
          });
        }
      }
    }
  } else if (fs.existsSync(goModPath)) {
    ecosystem = 'go';
    const content = fs.readFileSync(goModPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const m = line.trim().match(/^([a-zA-Z0-9._/-]+)\s+(v[0-9.a-zA-Z-]+)$/);
      if (m) {
        packages.push({ name: m[1], version: m[2], type: 'dependency', installedVersion: '', status: 'installed', ecosystem: 'go' });
      }
    }
  } else if (fs.existsSync(cargoPath)) {
    ecosystem = 'cargo';
    const content = fs.readFileSync(cargoPath, 'utf8');
    let inDeps = false;
    for (const line of content.split(/\r?\n/)) {
      if (line.trim() === '[dependencies]') {
        inDeps = true;
        continue;
      }
      if (line.trim().startsWith('[')) inDeps = false;
      if (inDeps) {
        const m = line.match(/^([a-zA-Z0-9_-]+)\s*=\s*"([^"]+)"/);
        if (m) {
          packages.push({ name: m[1], version: m[2], type: 'dependency', installedVersion: '', status: 'missing', ecosystem: 'cargo' });
        }
      }
    }
  }

  return {
    ecosystem,
    packages,
    summary: {
      total: packages.length,
      installed: packages.filter((p) => p.status === 'installed').length,
      missing: packages.filter((p) => p.status === 'missing').length,
      outdated: packages.filter((p) => p.status === 'outdated').length,
    },
  };
}

export async function installPackages(projectId, projectPath, packageNames = []) {
  const info = inspectPackages(projectPath);
  const eco = info.ecosystem;
  let cmd = 'npm';
  let args = ['install'];

  if (eco === 'npm' || eco === 'none') {
    cmd = 'npm';
    args = packageNames.length > 0 ? ['install', ...packageNames] : ['install'];
  } else if (eco === 'pip') {
    cmd = 'pip';
    args = packageNames.length > 0 ? ['install', ...packageNames] : ['install', '-r', 'requirements.txt'];
  } else if (eco === 'flutter') {
    cmd = 'flutter';
    args = packageNames.length > 0 ? ['pub', 'add', ...packageNames] : ['pub', 'get'];
  } else if (eco === 'go') {
    cmd = 'go';
    args = packageNames.length > 0 ? ['get', ...packageNames] : ['mod', 'tidy'];
  } else if (eco === 'cargo') {
    cmd = 'cargo';
    args = packageNames.length > 0 ? ['add', ...packageNames] : ['fetch'];
  }

  appendLog(projectId, `[pkg] Running: ${cmd} ${args.join(' ')}`);

  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: projectPath,
      shell: process.platform === 'win32',
      windowsHide: true,
    });
    let output = '';
    const onData = (chunk) => {
      const clean = stripAnsi(chunk.toString());
      output += clean;
      for (const line of clean.split(/\r?\n/)) {
        if (line.trim()) appendLog(projectId, line);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (err) => reject(err));
    child.on('exit', (code) => {
      if (code === 0) {
        appendLog(projectId, `[pkg] Install completed successfully.`);
        resolve({ success: true, output: output.trim().slice(-2000), packages: inspectPackages(projectPath) });
      } else {
        appendLog(projectId, `[pkg] Install exited with code ${code}.`);
        reject(new Error(output.trim().slice(-1200) || `Install failed with code ${code}`));
      }
    });
  });
}

// ---------- Console & Run (with Built-in Static HTTP Preview Server) ----------
function appendLog(projectId, line) {
  let state = runningProjects.get(projectId);
  if (!state) {
    state = { status: 'stopped', logs: [], urls: [], command: '', startedAt: null, child: null, staticServer: null };
    runningProjects.set(projectId, state);
  }
  const clean = stripAnsi(line);
  const entry = { ts: Date.now(), line: clean };
  state.logs.push(entry);
  if (state.logs.length > 500) state.logs = state.logs.slice(-500);

  // Detect localhost URLs
  const matches = clean.match(/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)(?:\/[^\s]*)?/gi) || [];
  for (const m of matches) {
    const normalized = m.replace('0.0.0.0', 'localhost').replace(/[),.;]+$/, '');
    if (!state.urls.includes(normalized)) {
      state.urls.push(normalized);
    }
  }

  broadcast('project_log', { projectId, entry, urls: state.urls });
}

export function getProjectLogs(projectId) {
  const state = runningProjects.get(projectId);
  return {
    status: state?.status || 'stopped',
    command: state?.command || '',
    urls: state?.urls || [],
    logs: state?.logs || [],
    startedAt: state?.startedAt || null,
  };
}

export function clearProjectLogs(projectId) {
  const state = runningProjects.get(projectId);
  if (state) state.logs = [];
  return { cleared: true };
}

export function detectStartCommand(projectPath) {
  const pkgPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const scripts = pkg.scripts || {};
      if (scripts.dev) return { type: 'process', command: 'npm', args: ['run', 'dev'], label: 'npm run dev' };
      if (scripts.start) return { type: 'process', command: 'npm', args: ['start'], label: 'npm start' };
    } catch {
      // fall through
    }
  }
  if (fs.existsSync(path.join(projectPath, 'app.py'))) {
    return { type: 'process', command: 'python', args: ['app.py'], label: 'python app.py' };
  }
  if (fs.existsSync(path.join(projectPath, 'main.py'))) {
    return { type: 'process', command: 'python', args: ['main.py'], label: 'python main.py' };
  }
  if (fs.existsSync(path.join(projectPath, 'pubspec.yaml'))) {
    return { type: 'process', command: 'flutter', args: ['run', '-d', 'chrome'], label: 'flutter run -d chrome' };
  }
  if (fs.existsSync(path.join(projectPath, 'go.mod'))) {
    return { type: 'process', command: 'go', args: ['run', '.'], label: 'go run .' };
  }
  if (fs.existsSync(path.join(projectPath, 'Cargo.toml'))) {
    return { type: 'process', command: 'cargo', args: ['run'], label: 'cargo run' };
  }
  if (fs.existsSync(path.join(projectPath, 'index.html'))) {
    return { type: 'static', label: 'Built-in static HTTP preview server' };
  }
  return null;
}

function startStaticServer(projectId, projectPath) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = (req.url || '/').split('?')[0];
      const rel = reqUrl === '/' ? 'index.html' : reqUrl.replace(/^\/+/, '');
      let filePath;
      try {
        filePath = resolveSafeProjectPath(projectPath, rel);
      } catch {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(projectPath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const url = `http://localhost:${addr.port}`;
      resolve({ server, url });
    });
  });
}

export async function runProject(project) {
  const existing = runningProjects.get(project.id);
  if (existing && existing.status === 'running') {
    return getProjectLogs(project.id);
  }

  const plan = detectStartCommand(project.path);
  if (!plan) {
    throw new Error('Could not auto-detect a start command for this project.');
  }

  const state = {
    status: 'running',
    logs: [],
    urls: [],
    command: plan.label,
    startedAt: Date.now(),
    child: null,
    staticServer: null,
  };
  runningProjects.set(project.id, state);
  broadcast('project_status', { projectId: project.id, status: 'running', command: plan.label, urls: [] });
  appendLog(project.id, `[soft-tech] Starting "${project.name}" with: ${plan.label}`);

  if (plan.type === 'static') {
    const { server, url } = await startStaticServer(project.id, project.path);
    state.staticServer = server;
    state.urls = [url];
    appendLog(project.id, `[preview] Static HTTP server live at ${url}`);
    broadcast('project_status', { projectId: project.id, status: 'running', command: plan.label, urls: state.urls });
    return getProjectLogs(project.id);
  }

  const child = spawn(plan.command, plan.args, {
    cwd: project.path,
    shell: process.platform === 'win32',
    windowsHide: true,
    env: { ...process.env, FORCE_COLOR: '0' },
  });
  state.child = child;

  const streamLogs = (stream) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (line.trim()) appendLog(project.id, line);
      }
    });
  };
  streamLogs(child.stdout);
  streamLogs(child.stderr);

  child.on('error', (err) => {
    appendLog(project.id, `[error] ${err.message}`);
    state.status = 'stopped';
    state.child = null;
    broadcast('project_status', { projectId: project.id, status: 'stopped', command: plan.label, urls: state.urls });
  });

  child.on('exit', (code) => {
    appendLog(project.id, `[soft-tech] Process exited with code ${code ?? 0}`);
    state.status = 'stopped';
    state.child = null;
    broadcast('project_status', { projectId: project.id, status: 'stopped', command: plan.label, urls: state.urls });
  });

  return getProjectLogs(project.id);
}

export async function stopProject(projectId) {
  const state = runningProjects.get(projectId);
  if (!state) return { status: 'stopped', logs: [], urls: [] };

  if (state.staticServer) {
    state.staticServer.close();
    state.staticServer = null;
    appendLog(projectId, '[soft-tech] Static preview server stopped.');
  }
  if (state.child) {
    const pid = state.child.pid;
    try {
      if (process.platform === 'win32' && pid) {
        spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true });
      } else {
        state.child.kill('SIGTERM');
      }
    } catch {
      // ignore
    }
    state.child = null;
    appendLog(projectId, '[soft-tech] Process stopped by user.');
  }
  state.status = 'stopped';
  broadcast('project_status', { projectId, status: 'stopped', command: state.command, urls: state.urls });
  return getProjectLogs(projectId);
}

export async function runSafeCommand(projectPath, command) {
  const trimmed = String(command || '').trim();
  const ALLOWED = /^(git\s+(status|log|branch|diff)|node\s+-v|npm\s+-v|npm\s+run\s+(lint|test|build)|python\s+--version|dir|ls|pwd|type\s+package\.json)/i;
  if (!ALLOWED.test(trimmed)) {
    throw new Error('Only safe read/check commands are allowed (git status/log/branch/diff, node/npm -v, npm run lint/test/build, python --version, dir/ls).');
  }
  const child = spawn(trimmed, { cwd: projectPath, shell: true, windowsHide: true });
  return new Promise((resolve) => {
    let out = '';
    const timer = setTimeout(() => {
      try { child.kill(); } catch {}
      resolve(out + '\n[timeout]');
    }, 15000);
    child.stdout.on('data', (d) => (out += stripAnsi(d.toString())));
    child.stderr.on('data', (d) => (out += stripAnsi(d.toString())));
    child.on('exit', () => {
      clearTimeout(timer);
      resolve(out.trim().slice(0, 6000) || '(no output)');
    });
  });
}

export function getWorkspaceRootInfo() {
  return { workspaceDir: getEnvConfig().workspaceDir };
}
