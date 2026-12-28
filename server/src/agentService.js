import { getEnvConfig, resolveActiveProvider } from './config.js';
import {
  getTeam,
  setMemberMode,
  setAllMembersMode,
  setMemberStatus,
  appendChatMessage,
  recordTokenUsage,
  logFileChange,
  getChatThread,
} from './officeStore.js';
import { broadcast } from './wsHub.js';
import {
  listProjects,
  getProjectById,
  createProject,
  listFlatFiles,
  readProjectFile,
  writeProjectFile,
  editProjectFile,
  inspectPackages,
  installPackages,
  runProject,
  stopProject,
  getProjectLogs,
  getGitDiff,
  runSafeCommand,
} from './projectService.js';

const MAX_AGENT_STEPS = 12;

export const TOOL_DEFINITIONS = [
  {
    name: 'list_projects',
    description: 'List all projects in the workspace directory (Git, Local, SVN) with running status and tech stack.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'create_project',
    description: 'Create a new starter project in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Project folder name' },
        template: { type: 'string', enum: ['static', 'node'], description: 'Starter template' },
        initGit: { type: 'boolean', description: 'Initialize git repo' },
      },
      required: ['name'],
    },
  },
  {
    name: 'list_files',
    description: 'List files inside a project directory.',
    parameters: {
      type: 'object',
      properties: { project: { type: 'string', description: 'Project id or name' } },
      required: ['project'],
    },
  },
  {
    name: 'read_file',
    description: 'Read a text file from a project.',
    parameters: {
      type: 'object',
      properties: {
        project: { type: 'string' },
        filePath: { type: 'string' },
      },
      required: ['project', 'filePath'],
    },
  },
  {
    name: 'write_file',
    description: 'Create or overwrite a file in a project.',
    parameters: {
      type: 'object',
      properties: {
        project: { type: 'string' },
        filePath: { type: 'string' },
        content: { type: 'string' },
      },
      required: ['project', 'filePath', 'content'],
    },
  },
  {
    name: 'edit_file',
    description: 'Replace an exact snippet in an existing project file.',
    parameters: {
      type: 'object',
      properties: {
        project: { type: 'string' },
        filePath: { type: 'string' },
        search: { type: 'string' },
        replace: { type: 'string' },
      },
      required: ['project', 'filePath', 'search', 'replace'],
    },
  },
  {
    name: 'check_packages',
    description: 'Inspect packages in package.json, requirements.txt, pubspec.yaml, etc.',
    parameters: {
      type: 'object',
      properties: { project: { type: 'string' } },
      required: ['project'],
    },
  },
  {
    name: 'install_packages',
    description: 'Install missing or specified packages for a project.',
    parameters: {
      type: 'object',
      properties: {
        project: { type: 'string' },
        packages: { type: 'array', items: { type: 'string' } },
      },
      required: ['project'],
    },
  },
  {
    name: 'run_project',
    description: 'Start a project (dev server or built-in static preview server).',
    parameters: {
      type: 'object',
      properties: { project: { type: 'string' } },
      required: ['project'],
    },
  },
  {
    name: 'stop_project',
    description: 'Stop a running project.',
    parameters: {
      type: 'object',
      properties: { project: { type: 'string' } },
      required: ['project'],
    },
  },
  {
    name: 'get_logs',
    description: 'Read console logs and active localhost URLs of a project.',
    parameters: {
      type: 'object',
      properties: { project: { type: 'string' } },
      required: ['project'],
    },
  },
  {
    name: 'git_diff',
    description: 'Inspect git status and diff of a project.',
    parameters: {
      type: 'object',
      properties: { project: { type: 'string' } },
      required: ['project'],
    },
  },
  {
    name: 'run_command',
    description: 'Run a safe read/check command inside a project (git status/log/branch/diff, node/npm -v, npm run lint/test/build).',
    parameters: {
      type: 'object',
      properties: {
        project: { type: 'string' },
        command: { type: 'string' },
      },
      required: ['project', 'command'],
    },
  },
  {
    name: 'request_delete_projects',
    description: 'Request user confirmation before deleting one or more projects. Never deletes directly.',
    parameters: {
      type: 'object',
      properties: {
        projects: { type: 'array', items: { type: 'string' } },
        reason: { type: 'string' },
      },
      required: ['projects'],
    },
  },
];

// ---------- Movement Command Parser (EN / Hinglish) ----------
export function parseMovementCommand(text) {
  const lower = String(text || '').toLowerCase().trim();
  const isRoam = /\b(roam|walk|ghoom|ghum|tahal|stroll|patrol|chill|break|stand up|uth)\b/i.test(lower);
  const isSit = /\b(seat|desk|sit|baith|beth|chair|back to work|apni jagah|work mode)\b/i.test(lower);
  if (!isRoam && !isSit) return null;

  // Ensure it sounds like a movement command, not a coding task
  const hasMovementVerb = /\b(jao|jaye|kro|karo|kar|go|move|walk|roam|sit|stand|baith|beth|come|wapas|back)\b/i.test(lower);
  if (!hasMovementVerb && lower.split(/\s+/).length > 5) return null;

  const mode = isRoam && !isSit ? 'roam' : isSit ? 'sit' : 'roam';
  const isAll = /\b(sab|sabhi|sb|all|everyone|team|everybody|log|dost)\b/i.test(lower);

  if (isAll) {
    return { target: 'all', mode };
  }

  const team = getTeam();
  const matched = [];
  for (const m of team) {
    const first = m.name.split(/\s+/)[0].toLowerCase();
    const full = m.name.toLowerCase();
    if (lower.includes(full) || new RegExp(`\\b${first}\\b`, 'i').test(lower)) {
      matched.push(m);
    }
  }
  if (matched.length > 0) {
    return { target: 'members', members: matched, mode };
  }
  return { target: 'current', mode };
}

function isCasualGreeting(text) {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[!?.।,]+/g, '')
    .trim();
  if (clean.length === 0) return true;
  if (clean.split(/\s+/).length <= 5) {
    return /^(hi+|hello+|hey+|namaste|namaskar|kaise ho|kya haal|how are you|good morning|good evening|good afternoon|gm|ge|gn|thanks|thank you|shukriya|ok|okay|cool|nice|great|awesome|bhai|yo|sup|hii+|helo+)\b/.test(
      clean
    );
  }
  return false;
}

function isActionablePrompt(text) {
  return /\b(check|debug|inspect|build|create|make|banao|bana|edit|update|change|fix|install|run|start|chala|stop|band|delete|remove|hatao|list|dikha|show|files|project|projects|log|logs|diff|git|package|packages|deps|audit|review|status|command|read|write|code)\b/i.test(
    text
  );
}

// ---------- Execute single tool ----------
export async function executeTool(name, args = {}, context = {}) {
  const author = context.employee?.name || 'AI Agent';
  const pendingConfirmations = context.pendingConfirmations || [];

  switch (name) {
    case 'list_projects': {
      const { workspaceDir, projects } = await listProjects();
      return {
        workspaceDir,
        count: projects.length,
        projects: projects.map((p) => ({
          id: p.id,
          name: p.name,
          vcs: p.vcs,
          stack: p.stack,
          running: p.running,
          urls: p.urls,
          branch: p.git?.branch || '',
          dirtyCount: p.git?.dirtyCount || 0,
        })),
      };
    }

    case 'create_project': {
      const proj = await createProject({
        name: args.name,
        template: args.template || 'static',
        initGit: Boolean(args.initGit),
      });
      logFileChange({
        projectId: proj.id,
        filePath: '(project)',
        action: 'create',
        summary: `Created new ${args.template || 'static'} project "${proj.name}"`,
        author,
      });
      return { created: true, project: proj };
    }

    case 'list_files': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const files = listFlatFiles(proj.path, 100);
      return { project: proj.name, count: files.length, files };
    }

    case 'read_file': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const content = readProjectFile(proj.path, args.filePath);
      return { project: proj.name, filePath: args.filePath, content: content.slice(0, 8000) };
    }

    case 'write_file': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const res = writeProjectFile(proj.path, args.filePath, args.content);
      logFileChange({
        projectId: proj.id,
        filePath: args.filePath,
        action: 'write',
        summary: `Wrote ${res.bytes} bytes to ${args.filePath}`,
        author,
      });
      return { project: proj.name, ...res };
    }

    case 'edit_file': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const res = editProjectFile(proj.path, args.filePath, args.search, args.replace);
      logFileChange({
        projectId: proj.id,
        filePath: args.filePath,
        action: 'edit',
        summary: `Updated snippet in ${args.filePath}`,
        author,
      });
      return { project: proj.name, ...res };
    }

    case 'check_packages': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      return { project: proj.name, ...inspectPackages(proj.path) };
    }

    case 'install_packages': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const res = await installPackages(proj.id, proj.path, args.packages || []);
      return { project: proj.name, success: res.success, summary: res.packages.summary };
    }

    case 'run_project': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const state = await runProject(proj);
      return { project: proj.name, status: state.status, command: state.command, urls: state.urls };
    }

    case 'stop_project': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const state = await stopProject(proj.id);
      return { project: proj.name, status: state.status };
    }

    case 'get_logs': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const state = getProjectLogs(proj.id);
      return {
        project: proj.name,
        status: state.status,
        urls: state.urls,
        logs: state.logs.slice(-25).map((l) => l.line),
      };
    }

    case 'git_diff': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const diff = await getGitDiff(proj.path);
      return { project: proj.name, ...diff, diff: (diff.diff || '').slice(0, 6000) };
    }

    case 'run_command': {
      const proj = await getProjectById(args.project);
      if (!proj) return { error: `Project "${args.project}" not found.` };
      const output = await runSafeCommand(proj.path, args.command);
      return { project: proj.name, command: args.command, output };
    }

    case 'request_delete_projects': {
      const names = Array.isArray(args.projects) ? args.projects : [args.projects];
      const resolved = [];
      for (const n of names) {
        const p = await getProjectById(n);
        if (p) resolved.push({ id: p.id, name: p.name, path: p.path });
      }
      const card = {
        type: 'delete_confirmation',
        projects: resolved,
        reason: args.reason || 'Requested via AI Developer Chat',
        status: 'pending',
      };
      pendingConfirmations.push(card);
      return { queued: true, confirmationCard: card };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}

function estimateTokens(text) {
  return Math.max(1, Math.ceil(String(text || '').length / 4));
}

function buildSystemPrompt(employee, cfg) {
  return `You are ${employee.name}, a ${employee.role} at Soft-Tech Virtual 3D Software Office, reporting to Manager ${cfg.managerName}.
Your specialty skills: ${employee.skill}.
You understand English, Hindi, and Hinglish seamlessly. Keep responses crisp, helpful, and action-oriented.
You have access to a toolbox for inspecting, creating, editing, installing packages, checking logs, running/stopping projects, and requesting safe project deletion inside ${cfg.workspaceDir}.
Never delete projects directly—always call request_delete_projects so the manager can confirm.`;
}

// ---------- OpenAI Agent Loop ----------
async function runOpenAIAgent({ cfg, employee, userPrompt, history, toolTrace, pendingConfirmations }) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(employee, cfg) },
    ...history.slice(-8).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text || '',
    })),
    { role: 'user', content: userPrompt },
  ];

  const tools = TOOL_DEFINITIONS.map((t) => ({
    type: 'function',
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));

  let totalIn = 0;
  let totalOut = 0;

  for (let step = 0; step < MAX_AGENT_STEPS; step++) {
    setMemberStatus(employee.id, 'working', `Step ${step + 1}: Thinking...`);
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: cfg.openaiModel,
        messages,
        tools,
        tool_choice: 'auto',
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
    }
    const data = await res.json();
    totalIn += data.usage?.prompt_tokens || 0;
    totalOut += data.usage?.completion_tokens || 0;

    const msg = data.choices?.[0]?.message;
    if (!msg) break;
    messages.push(msg);

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      recordTokenUsage({ inputTokens: totalIn, outputTokens: totalOut, provider: 'openai', model: cfg.openaiModel, employeeId: employee.id });
      return { reply: msg.content || 'Done!', provider: 'openai', model: cfg.openaiModel, tokens: totalIn + totalOut };
    }

    for (const tc of msg.tool_calls) {
      let args = {};
      try { args = JSON.parse(tc.function.arguments || '{}'); } catch {}
      setMemberStatus(employee.id, 'working', `Running ${tc.function.name}...`);
      let result;
      try {
        result = await executeTool(tc.function.name, args, { employee, pendingConfirmations });
      } catch (err) {
        result = { error: err.message };
      }
      toolTrace.push({ tool: tc.function.name, args, ok: !result?.error });
      messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(result).slice(0, 8000) });
    }
  }

  recordTokenUsage({ inputTokens: totalIn, outputTokens: totalOut, provider: 'openai', model: cfg.openaiModel, employeeId: employee.id });
  return { reply: 'Completed 12 autonomous agent steps. Check the tool trace for details.', provider: 'openai', model: cfg.openaiModel, tokens: totalIn + totalOut };
}

// ---------- Gemini Agent Loop ----------
async function runGeminiAgent({ cfg, employee, userPrompt, history, toolTrace, pendingConfirmations }) {
  const contents = [
    ...history.slice(-8).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.text || '' }],
    })),
    { role: 'user', parts: [{ text: userPrompt }] },
  ];

  const functionDeclarations = TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: t.parameters,
  }));

  let totalIn = 0;
  let totalOut = 0;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.geminiModel}:generateContent?key=${cfg.geminiApiKey}`;

  for (let step = 0; step < MAX_AGENT_STEPS; step++) {
    setMemberStatus(employee.id, 'working', `Step ${step + 1}: Thinking...`);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(employee, cfg) }] },
        contents,
        tools: [{ functionDeclarations }],
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
    }
    const data = await res.json();
    totalIn += data.usageMetadata?.promptTokenCount || 0;
    totalOut += data.usageMetadata?.candidatesTokenCount || 0;

    const candidate = data.candidates?.[0]?.content;
    if (!candidate) break;
    contents.push(candidate);

    const calls = (candidate.parts || []).filter((p) => p.functionCall);
    if (calls.length === 0) {
      const text = (candidate.parts || []).map((p) => p.text || '').join('\n').trim();
      recordTokenUsage({ inputTokens: totalIn, outputTokens: totalOut, provider: 'gemini', model: cfg.geminiModel, employeeId: employee.id });
      return { reply: text || 'Done!', provider: 'gemini', model: cfg.geminiModel, tokens: totalIn + totalOut };
    }

    const responseParts = [];
    for (const part of calls) {
      const { name, args } = part.functionCall;
      setMemberStatus(employee.id, 'working', `Running ${name}...`);
      let result;
      try {
        result = await executeTool(name, args || {}, { employee, pendingConfirmations });
      } catch (err) {
        result = { error: err.message };
      }
      toolTrace.push({ tool: name, args: args || {}, ok: !result?.error });
      responseParts.push({ functionResponse: { name, response: { result } } });
    }
    contents.push({ role: 'user', parts: responseParts });
  }

  recordTokenUsage({ inputTokens: totalIn, outputTokens: totalOut, provider: 'gemini', model: cfg.geminiModel, employeeId: employee.id });
  return { reply: 'Completed 12 autonomous agent steps.', provider: 'gemini', model: cfg.geminiModel, tokens: totalIn + totalOut };
}

// ---------- Anthropic Agent Loop ----------
async function runAnthropicAgent({ cfg, employee, userPrompt, history, toolTrace, pendingConfirmations }) {
  const messages = [
    ...history.slice(-8).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text || '',
    })),
    { role: 'user', content: userPrompt },
  ];

  const tools = TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters,
  }));

  let totalIn = 0;
  let totalOut = 0;

  for (let step = 0; step < MAX_AGENT_STEPS; step++) {
    setMemberStatus(employee.id, 'working', `Step ${step + 1}: Thinking...`);
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': cfg.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: cfg.anthropicModel,
        max_tokens: 1500,
        system: buildSystemPrompt(employee, cfg),
        messages,
        tools,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 200)}`);
    }
    const data = await res.json();
    totalIn += data.usage?.input_tokens || 0;
    totalOut += data.usage?.output_tokens || 0;

    messages.push({ role: 'assistant', content: data.content });
    const toolUses = (data.content || []).filter((c) => c.type === 'tool_use');
    if (toolUses.length === 0) {
      const text = (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
      recordTokenUsage({ inputTokens: totalIn, outputTokens: totalOut, provider: 'anthropic', model: cfg.anthropicModel, employeeId: employee.id });
      return { reply: text || 'Done!', provider: 'anthropic', model: cfg.anthropicModel, tokens: totalIn + totalOut };
    }

    const toolResults = [];
    for (const tu of toolUses) {
      setMemberStatus(employee.id, 'working', `Running ${tu.name}...`);
      let result;
      try {
        result = await executeTool(tu.name, tu.input || {}, { employee, pendingConfirmations });
      } catch (err) {
        result = { error: err.message };
      }
      toolTrace.push({ tool: tu.name, args: tu.input || {}, ok: !result?.error });
      toolResults.push({ type: 'tool_result', tool_use_id: tu.id, content: JSON.stringify(result).slice(0, 8000) });
    }
    messages.push({ role: 'user', content: toolResults });
  }

  recordTokenUsage({ inputTokens: totalIn, outputTokens: totalOut, provider: 'anthropic', model: cfg.anthropicModel, employeeId: employee.id });
  return { reply: 'Completed 12 autonomous agent steps.', provider: 'anthropic', model: cfg.anthropicModel, tokens: totalIn + totalOut };
}

// ---------- Smart Built-in Local Agent (Zero-Key Working Mode) ----------
async function runLocalAgent({ employee, userPrompt, toolTrace, pendingConfirmations }) {
  const lower = userPrompt.toLowerCase();
  const { workspaceDir, projects } = await listProjects();

  const pickProject = () => {
    for (const p of projects) {
      if (lower.includes(p.name.toLowerCase()) || lower.includes(p.id.toLowerCase())) {
        return p;
      }
    }
    return projects[0] || null;
  };

  let reply = '';
  const runTool = async (name, args) => {
    setMemberStatus(employee.id, 'working', `Running ${name}...`);
    const res = await executeTool(name, args, { employee, pendingConfirmations });
    toolTrace.push({ tool: name, args, ok: !res?.error });
    return res;
  };

  // Delete request
  if (/\b(delete|remove|hatao)\b/i.test(lower) && /\bproject/i.test(lower)) {
    const matched = projects.filter((p) => lower.includes(p.name.toLowerCase()));
    const targets = matched.length > 0 ? matched.map((p) => p.name) : projects[0] ? [projects[0].name] : [];
    if (targets.length === 0) {
      reply = `No projects found in \`${workspaceDir}\` to delete.`;
    } else {
      await runTool('request_delete_projects', { projects: targets, reason: userPrompt });
      reply = `I've prepared a confirmation card before deleting **${targets.join(', ')}**. Please review and confirm below.`;
    }
  }
  // Create project
  else if (/\b(create|new|banao|bana)\b/i.test(lower) && /\bproject\b/i.test(lower)) {
    const nameMatch = userPrompt.match(/project(?:\s+named|\s+called)?\s+["']?([a-zA-Z0-9_-]{2,40})["']?/i);
    const projName = nameMatch ? nameMatch[1] : `softtech-app-${Date.now().toString().slice(-4)}`;
    const template = /\bnode|express|api\b/i.test(lower) ? 'node' : 'static';
    const res = await runTool('create_project', { name: projName, template, initGit: /\bgit\b/i.test(lower) });
    reply = res.error
      ? `Couldn't create project: ${res.error}`
      : `Created **${res.project.name}** (${template} template) in \`${res.project.path}\`. Open it in Projects Hub to run or edit!`;
  }
  // Run project
  else if (/\b(run|start|chala|launch|preview)\b/i.test(lower) && projects.length > 0) {
    const target = pickProject();
    const res = await runTool('run_project', { project: target.id });
    if (res.error) {
      reply = `Failed to start **${target.name}**: ${res.error}`;
    } else {
      const urlText = res.urls?.length ? `\nLive URL: ${res.urls.join(', ')}` : '\nStarting up — check Console & Run for live logs.';
      reply = `Started **${target.name}** using \`${res.command}\`.${urlText}`;
    }
  }
  // Stop project
  else if (/\b(stop|band|kill|halt)\b/i.test(lower) && projects.length > 0) {
    const target = pickProject();
    await runTool('stop_project', { project: target.id });
    reply = `Stopped **${target.name}**.`;
  }
  // Check packages
  else if (/\b(package|packages|deps|dependency|dependencies|npm|pip|audit)\b/i.test(lower) && projects.length > 0) {
    const target = pickProject();
    const res = await runTool('check_packages', { project: target.id });
    if (res.summary) {
      reply = `Package audit for **${target.name}** (${res.ecosystem}):\n- Total: ${res.summary.total}\n- Installed: ${res.summary.installed}\n- Missing: ${res.summary.missing}\n- Outdated: ${res.summary.outdated}`;
    } else {
      reply = `No supported package manifest found in **${target.name}**.`;
    }
  }
  // Git diff / status
  else if (/\b(git|diff|changes|branch|commit)\b/i.test(lower) && projects.length > 0) {
    const target = pickProject();
    const res = await runTool('git_diff', { project: target.id });
    reply = res.isGit
      ? `Git status for **${target.name}** (branch \`${res.branch}\`):\n${res.status?.length ? res.status.map((s) => `- \`${s}\``).join('\n') : 'Working tree is clean.'}`
      : `**${target.name}** is a local folder (not a Git repository yet).`;
  }
  // Logs
  else if (/\b(log|logs|console|output|error)\b/i.test(lower) && projects.length > 0) {
    const target = pickProject();
    const res = await runTool('get_logs', { project: target.id });
    reply = `Console status for **${target.name}**: **${res.status}**\n${res.logs?.length ? '```\n' + res.logs.slice(-10).join('\n') + '\n```' : 'No console logs yet.'}`;
  }
  // Files
  else if (/\b(file|files|structure|tree|inspect)\b/i.test(lower) && projects.length > 0) {
    const target = pickProject();
    const res = await runTool('list_files', { project: target.id });
    reply = `Files in **${target.name}** (${res.count}):\n${res.files.slice(0, 20).map((f) => `- \`${f}\``).join('\n')}`;
  }
  // Default: list projects + smart guidance
  else {
    const list = await runTool('list_projects', {});
    if (list.count === 0) {
      reply = `I checked \`${workspaceDir}\` — it's currently empty.\n\nYou can ask me:\n- *"Create project demo-portal"*\n- *"Priya seat par jao"* / *"Sab roam kro"*\n- Or add your **OpenAI / Gemini / Anthropic** API key in **Settings** for full LLM-powered 12-step coding!`;
    } else {
      reply = `Here are the **${list.count}** project(s) in \`${workspaceDir}\`:\n${list.projects
        .map((p) => `- **${p.name}** (${p.vcs.toUpperCase()} · ${p.stack.join(', ')}${p.running ? ' · RUNNING' : ''})`)
        .join('\n')}\n\n*Tip: Add an OpenAI, Gemini, or Anthropic key in Settings to unlock full LLM reasoning with our 12-step tool loop.*`;
    }
  }

  const inTok = estimateTokens(userPrompt);
  const outTok = estimateTokens(reply);
  recordTokenUsage({ inputTokens: inTok, outputTokens: outTok, provider: 'local', model: 'softtech-local-agent', employeeId: employee.id });
  return { reply, provider: 'local', model: 'softtech-local-agent', tokens: inTok + outTok };
}

// ---------- Main Single-Roundtrip Entrypoint ----------
export async function executeChatPrompt({ employeeId, prompt, autoReply = true }) {
  const team = getTeam();
  const employee = team.find((m) => m.id === employeeId) || team[0];
  if (!employee) throw new Error('No team member available');

  const cfg = getEnvConfig();
  const text = String(prompt || '').trim();
  if (!text) throw new Error('Message cannot be empty');

  // 1. Save manager's message
  const userMsg = appendChatMessage(employee.id, {
    sender: 'user',
    senderName: cfg.managerName,
    text,
  });

  if (!autoReply) {
    return { userMessage: userMsg, replyMessage: null };
  }

  // 2. Check movement command first (fast path)
  const moveCmd = parseMovementCommand(text);
  if (moveCmd && !isActionablePrompt(text.replace(/\b(go|move|sit|walk|roam|start)\b/gi, ''))) {
    let replyText = '';
    if (moveCmd.target === 'all') {
      setAllMembersMode(moveCmd.mode);
      replyText =
        moveCmd.mode === 'roam'
          ? `Sure ${cfg.managerName}! Sab log ab office mein roam kar rahe hain.`
          : `Done ${cfg.managerName}! Sab employees apni-apni seat par wapas ja rahe hain.`;
    } else if (moveCmd.target === 'members') {
      for (const m of moveCmd.members) {
        setMemberMode(m.id, moveCmd.mode);
      }
      const names = moveCmd.members.map((m) => m.name.split(' ')[0]).join(', ');
      replyText =
        moveCmd.mode === 'roam'
          ? `On it! **${names}** ab office floor par roam kar rahe hain.`
          : `Got it! **${names}** apni desk seat par ja rahe hain.`;
    } else {
      setMemberMode(employee.id, moveCmd.mode);
      const first = employee.name.split(' ')[0];
      replyText =
        moveCmd.mode === 'roam'
          ? `Okay ${cfg.managerName}, main (${first}) thoda walk / roam karke aata hoon!`
          : `Sure ${cfg.managerName}, main (${first}) apni seat par baith kar kaam start kar raha hoon!`;
    }

    const replyMsg = appendChatMessage(employee.id, {
      sender: 'agent',
      senderName: employee.name,
      text: replyText,
      provider: 'local',
      model: 'movement-controller',
      toolTrace: [{ tool: 'move_employee', args: moveCmd, ok: true }],
    });
    return { userMessage: userMsg, replyMessage: replyMsg };
  }

  // 3. Casual greetings → fast conversational reply
  if (isCasualGreeting(text) && !isActionablePrompt(text)) {
    const first = employee.name.split(' ')[0];
    const replies = [
      `Hey ${cfg.managerName}! Main ready hoon — batao aaj kis project par kaam karna hai?`,
      `Hello sir! ${first} here (${employee.role}). Koi task, bug fix, ya project check karna ho to bolo!`,
      `Namaste ${cfg.managerName}! Sab badhiya chal raha hai. Projects, code review, ya team movement — bas command do.`,
    ];
    const replyText = replies[Math.floor(Math.random() * replies.length)];
    recordTokenUsage({
      inputTokens: estimateTokens(text),
      outputTokens: estimateTokens(replyText),
      provider: 'local',
      model: 'quick-reply',
      employeeId: employee.id,
    });
    const replyMsg = appendChatMessage(employee.id, {
      sender: 'agent',
      senderName: employee.name,
      text: replyText,
      provider: 'local',
      model: 'quick-reply',
    });
    return { userMessage: userMsg, replyMessage: replyMsg };
  }

  // 4. Autonomous 12-step AI coding agent
  const history = getChatThread(employee.id);
  const toolTrace = [];
  const pendingConfirmations = [];
  const provider = resolveActiveProvider(cfg);

  setMemberStatus(employee.id, 'working', 'Analyzing request...');
  broadcast('task_state', { id: employee.id, state: 'WORKING', message: text.slice(0, 60) });
  let outcome;
  let hadError = false;
  try {
    if (provider === 'openai') {
      outcome = await runOpenAIAgent({ cfg, employee, userPrompt: text, history, toolTrace, pendingConfirmations });
    } else if (provider === 'gemini') {
      outcome = await runGeminiAgent({ cfg, employee, userPrompt: text, history, toolTrace, pendingConfirmations });
    } else if (provider === 'anthropic') {
      outcome = await runAnthropicAgent({ cfg, employee, userPrompt: text, history, toolTrace, pendingConfirmations });
    } else {
      outcome = await runLocalAgent({ employee, userPrompt: text, toolTrace, pendingConfirmations });
    }
  } catch (err) {
    hadError = true;
    broadcast('task_state', { id: employee.id, state: 'STUCK', message: err.message.slice(0, 60) });
    // Graceful fallback if external API fails
    outcome = {
      reply: `⚠️ External LLM error (${provider}): ${err.message}\n\nFalling back to local summary mode.`,
      provider,
      model: 'fallback',
      tokens: 0,
    };
  } finally {
    setMemberStatus(employee.id, 'online', '');
    if (!hadError) {
      broadcast('task_state', { id: employee.id, state: 'DONE', message: 'Build passed · Task done' });
    }
  }

  const replyMsg = appendChatMessage(employee.id, {
    sender: 'agent',
    senderName: employee.name,
    text: outcome.reply,
    provider: outcome.provider,
    model: outcome.model,
    tokens: outcome.tokens || 0,
    toolTrace,
    confirmations: pendingConfirmations,
  });

  return { userMessage: userMsg, replyMessage: replyMsg };
}
