// Autonomous office behavior Finite State Machine (FSM) + Central Activity Coordinator
// Guarantees:
// 1. Autonomous life starts IMMEDIATELY on app launch (works day & night, zero clicks needed).
// 2. At any moment without real tasks, AT LEAST 4 of 6 employees are away from desks doing varied activities.
// 3. Employees with no task stay at desk only 10-28 seconds before picking a new activity.
// 4. Pool balls ONLY move when actual players are standing at the pool table (max 2 players taking turns).
// 5. "All Sit" is temporary (60 seconds), then autonomous life resumes automatically.

export const BEHAVIOR_STATES = {
  WORKING: 'WORKING',
  STUCK: 'STUCK',
  DONE: 'DONE',
  CHAI: 'CHAI',
  CHAT_GROUP: 'CHAT_GROUP',
  MEETING: 'MEETING',
  LOUNGE: 'LOUNGE',
  POOL: 'POOL',
  WALK: 'WALK',
  LUNCH: 'LUNCH',
  IDLE_DESK: 'IDLE_DESK',
};

export const STATUS_META = {
  WORKING: { label: 'Working', color: 'amber', away: false, prop: null },
  STUCK: { label: 'Stuck', color: 'red', away: false, prop: null },
  DONE: { label: 'Done', color: 'emerald', away: false, prop: null },
  CHAI: { label: 'Chai', color: 'orange', away: true, prop: 'cup' },
  CHAT_GROUP: { label: 'Chatting', color: 'violet', away: true, prop: null },
  MEETING: { label: 'Meeting', color: 'indigo', away: true, prop: null },
  LOUNGE: { label: 'Lounge', color: 'sky', away: true, prop: 'cup' },
  POOL: { label: 'Playing', color: 'teal', away: true, prop: 'cue' },
  WALK: { label: 'Walking', color: 'emerald', away: true, prop: null },
  LUNCH: { label: 'Lunch', color: 'rose', away: true, prop: 'plate' },
  IDLE_DESK: { label: 'At Desk', color: 'blue', away: false, prop: null },
};

// All spots verified collision-free against 28x20 layout AABBs!
export const ZONE_SPOTS = {
  chai: [
    [6.1, 1.3],
    [7.4, 1.3],
    [6.8, 2.0],
  ],
  // Clear walkway between COFFEE_TABLE (z=5.75) and LOUNGE_SOFA (z=8.55)
  lounge: [
    [-1.2, 7.15],
    [-0.2, 7.25],
    [0.8, 7.15],
  ],
  // 2 players face table ends holding cues; extra watchers stand at sides
  pool: [
    [-10.65, 6.8], // Player 1 (West end)
    [-6.95, 6.8],  // Player 2 (East end)
    [-8.8, 5.4],   // Spectator North
    [-8.8, 8.25],  // Spectator South
  ],
  // Cafeteria dining spots around Table A & Table B
  lunch: [
    [6.9, 3.9],
    [8.3, 3.9],
    [6.9, 6.1],
    [8.3, 6.1],
    [8.7, 6.5],
    [10.1, 8.7],
  ],
  // Inside Glass-Wall Meeting Room (near conference table & sprint whiteboard)
  meeting: [
    [7.4, -3.5],
    [9.2, -3.5],
    [11.0, -3.5],
    [9.2, -7.8],
  ],
  chatCircles: [
    // Central promenade huddle
    [
      [1.2, 2.8],
      [2.2, 2.8],
      [1.7, 3.6],
    ],
    // Near workspace hallway
    [
      [-3.0, -0.2],
      [-2.0, -0.2],
      [-2.5, 0.6],
    ],
  ],
};

function hashSeed(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getRoleMonitorMode(member = {}) {
  const role = String(member.role || '').toLowerCase();
  if (role.includes('manager') || member.isManager) return 'dashboard';
  if (role.includes('frontend') || role.includes('ui') || role.includes('mobile') || role.includes('product')) {
    return 'design';
  }
  if (role.includes('devops') || role.includes('qa') || role.includes('test')) {
    return 'terminal';
  }
  return 'code';
}

export function createPersonality(member) {
  const r = seededRand(hashSeed(member.id || member.name || 'dev'));
  return {
    // Employee stays at desk ONLY 10-28 seconds when idle!
    deskMin: 10 + r() * 6,
    deskMax: 18 + r() * 10,
    // Activity duration before switching to another activity
    breakDurationMin: 14 + r() * 6,
    breakDurationMax: 22 + r() * 10,
    lunchDelaySec: 0.8 + r() * 6.0,
    chaiWeight: 0.22 + r() * 0.12,
    chatWeight: 0.18 + r() * 0.12,
    meetingWeight: 0.18 + r() * 0.12,
    loungeWeight: 0.14 + r() * 0.1,
    poolWeight: 0.22 + r() * 0.12,
    walkWeight: 0.16 + r() * 0.1,
  };
}

export function isLunchTimeNow(forceLunch = false) {
  if (forceLunch) return true;
  const h = new Date().getHours();
  return h === 13; // 1:00 PM - 1:59 PM local time
}

const AWAY_ACTIVITIES = [
  BEHAVIOR_STATES.POOL,
  BEHAVIOR_STATES.CHAI,
  BEHAVIOR_STATES.MEETING,
  BEHAVIOR_STATES.CHAT_GROUP,
  BEHAVIOR_STATES.LOUNGE,
  BEHAVIOR_STATES.WALK,
];

/**
 * Guaranteed initial activity distribution on app launch (works day & night, zero clicks!):
 * - 2 players head straight to Pool Table
 * - 1 heads to Chai Corner
 * - 2 head into Meeting Room discussion
 * - 1 starts at Desk (briefly for 10-16s, then rotates out!)
 * => 5 of 6 employees visibly moving into different activities within seconds of launch!
 */
export function getInitialLaunchActivity(memberIndex = 0) {
  const schedule = [
    { state: BEHAVIOR_STATES.IDLE_DESK, delay: 11 }, // Manish checks desk briefly (11s) then moves
    { state: BEHAVIOR_STATES.POOL, delay: 0.6 },     // Priya -> Pool Player 1
    { state: BEHAVIOR_STATES.CHAI, delay: 1.4 },     // Rahul -> Chai Corner
    { state: BEHAVIOR_STATES.MEETING, delay: 2.0 },  // Ananya -> Meeting Room
    { state: BEHAVIOR_STATES.POOL, delay: 2.8 },     // Vikram -> Pool Player 2
    { state: BEHAVIOR_STATES.MEETING, delay: 3.4 },  // Neha -> Meeting Room
  ];
  return schedule[memberIndex % schedule.length];
}

/**
 * Central Activity Coordinator — picks the next activity for an employee based on what
 * colleagues are currently doing, ensuring:
 * - At least 4 of 6 idle employees remain away from their desks at any moment.
 * - Up to 2 players play Pool together.
 * - Employees rotate through distinct activities (no repeating the same one back-to-back).
 */
export function pickCoordinatedActivity({ memberId, currentState, allStates = {}, personality }) {
  const counts = {};
  let awayCount = 0;
  for (const [id, st] of Object.entries(allStates)) {
    if (id === memberId) continue;
    counts[st] = (counts[st] || 0) + 1;
    if (STATUS_META[st]?.away) awayCount++;
  }

  // If fewer than 4 others are away, force picking an away activity!
  const mustBeAway = awayCount < 4;

  if (!mustBeAway && currentState !== BEHAVIOR_STATES.IDLE_DESK && Math.random() < 0.25) {
    return BEHAVIOR_STATES.IDLE_DESK;
  }

  // Score away activities preferring under-represented ones (and cap Pool at 2 players, Chai at 2)
  const candidates = AWAY_ACTIVITIES.filter((a) => {
    if (a === currentState) return false;
    if (a === BEHAVIOR_STATES.POOL && (counts[a] || 0) >= 2) return false;
    if (a === BEHAVIOR_STATES.CHAI && (counts[a] || 0) >= 2) return false;
    if (a === BEHAVIOR_STATES.LOUNGE && (counts[a] || 0) >= 2) return false;
    return true;
  });

  if (candidates.length === 0) return BEHAVIOR_STATES.WALK;

  // Prefer activities with fewest people right now + slight personality randomness
  candidates.sort((a, b) => (counts[a] || 0) - (counts[b] || 0) + (Math.random() - 0.5) * 1.2);
  return candidates[0];
}

export function pickZoneSpot(state, memberIndex = 0, slotOverride = null) {
  if (state === BEHAVIOR_STATES.CHAI) {
    const arr = ZONE_SPOTS.chai;
    return arr[(slotOverride ?? memberIndex) % arr.length];
  }
  if (state === BEHAVIOR_STATES.LOUNGE) {
    const arr = ZONE_SPOTS.lounge;
    return arr[(slotOverride ?? memberIndex) % arr.length];
  }
  if (state === BEHAVIOR_STATES.POOL) {
    const arr = ZONE_SPOTS.pool;
    return arr[(slotOverride ?? memberIndex) % 2]; // Players occupy West/East ends (slots 0 & 1)!
  }
  if (state === BEHAVIOR_STATES.LUNCH) {
    const arr = ZONE_SPOTS.lunch;
    return arr[(slotOverride ?? memberIndex) % arr.length];
  }
  if (state === BEHAVIOR_STATES.MEETING) {
    const arr = ZONE_SPOTS.meeting;
    return arr[(slotOverride ?? memberIndex) % arr.length];
  }
  if (state === BEHAVIOR_STATES.CHAT_GROUP) {
    const circle = ZONE_SPOTS.chatCircles[memberIndex % ZONE_SPOTS.chatCircles.length];
    return circle[(slotOverride ?? memberIndex) % circle.length];
  }
  return [0, 2.8];
}

// Lightweight state-change logger sent to local server for 2-minute live verification
export function logSimTransition({ employee, from, to, detail = '' }) {
  const entry = {
    ts: new Date().toISOString(),
    time: new Date().toLocaleTimeString([], { hour12: false }),
    employee,
    from,
    to,
    detail,
  };
  if (typeof window !== 'undefined') {
    window.__softTechSimLog = window.__softTechSimLog || [];
    window.__softTechSimLog.push(entry);
    console.log(`[SIM ${entry.time}] ${employee}: ${from} -> ${to}${detail ? ` (${detail})` : ''}`);
    // Non-blocking fire-and-forget log to local Node server
    fetch('/api/sim/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }).catch(() => {});
  }
}
