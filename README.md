# Soft-Tech — Virtual 3D Software Office

A local Windows 3D virtual software office built for Manager **Manish Maurya**, powered by React, Three.js, Node.js, WebSockets, and autonomous AI developer agents.

---

## Features

### 3D Virtual Office (`/`)
- Interactive daylight 3D office built with **Three.js** (`@react-three/fiber` + `@react-three/drei`) using procedural geometry and textures (no external 3D assets).
- Custom styled **`SOFT·TECH`** wall logo plaque, live moving wall clock, oak wood plank floor, LED accent lighting, framed artwork, desks with dual/single code-textured monitors, laptops, desk telephones, lamps, lounge sofa, coffee table, bookshelf, and water cooler.
- Human-style 3D office employees dressed in formal **coat-pant suits** with blinking eyes, varied skin tones/hairstyles, and smooth sitting/typing/walking animations.
- **Open-aisle BFS pathfinding & AABB obstacle collision** so employees walk cleanly through corridors and never pass through desks, chairs, sofas, or walls.
- Orbit, zoom, and pan camera controls. Click any employee to focus and open their chat thread.

### Autonomous AI Developer Chat (Right Panel)
- Single-roundtrip prompt execution (`POST /api/chat/execute` with `autoReply: true`):
  - Casual greetings receive quick conversational replies.
  - Actionable English/Hinglish prompts (check, debug, inspect, build, edit, install, run, stop, delete) go straight to an autonomous **12-step AI coding agent**.
- Agent toolbox (`server/src/agentService.js`):
  - `list_projects`, `create_project`, `list_files`, `read_file`, `write_file`, `edit_file`, `check_packages`, `install_packages`, `run_project`, `stop_project`, `get_logs`, `git_diff`, `run_command` (safe checks only), `request_delete_projects` (confirmation card).
- Live animated `working...` loader and spinning/disabled states across all action buttons while operations run.
- Movement commands by name (or `"sab"` / `"all"`), e.g., `"priya seat par jao"` or `"sab roam kro"`.

### Projects Hub (`/projects` & `/projects/:id`)
- Scans `WORKSPACE_DIR` (default `D:\Projects`) and organizes projects into **Git**, **Local**, and **SVN** table tabs.
- Dedicated project workspace view with 4 tabs:
  - **Changes & Diff**: AI agent file edits log + syntax-colored Git diff.
  - **Console & Run**: Auto-detects start command (`npm run dev/start`, Python, Flutter, Go, Cargo, or built-in static HTTP preview server for `index.html`), strips ANSI codes, streams logs via WebSocket, and shows clickable localhost URLs.
  - **Packages**: Inspects `package.json`, `requirements.txt`, `pubspec.yaml`, etc. with status (`installed`, `missing`, `outdated`), single `Install`, and `Install All` (with confirmation).
  - **Files**: Real folder and file tree inside the workspace.
- Git actions (`Pull`, `Commit`, `Push` with confirmation, `Clone`), `Open Folder`, and safe `Delete Project` confirmation modal.

### Team Management (`/teams`)
- Manage your AI manager and developers stored locally in `server/data/team.json`.
- Simplified **Hire AI Developer** modal (`Name`, `Role`, `AI Skill`).
- Direct **Sit at Desk** / **Roam** controls and remove action with loading indicators.

### AI Automation (`/automation`)
- Create manual or interval automations via form or natural-language prompt (**Create with AI** in English/Hinglish/Hindi).
- Supports AI code review, package audit, daily standup, workspace scan, Git pull + summary, and custom prompts.
- Automatic background scheduler (`server/src/automationService.js`).

### Usage Limits & Settings (`/settings`)
- Sidebar **Usage Limits** widget tracks real **5-Hour Limit** and **Weekly Limit** token usage from LLM API calls (persisted in `server/data/tokenUsage.json`).
- Configure profile, Light/Dark theme, token limits, workspace path, 3D quality (`high`/`low`), and API keys (saved locally to `.env`).
