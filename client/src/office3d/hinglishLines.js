// Pre-written local Hinglish speech lines — ZERO AI/LLM API calls!
// Contextual to what each employee is currently doing in Soft-Tech Office.

export const HINGLISH_LINES = {
  CHAI: [
    'Ek cutting chai ho jaye!',
    'Bhai coffee strong banana aaj',
    'Neend aa rahi thi, chai saved me ☕',
    'Chalo 5 min chai break!',
    'Adrak wali chai best hoti hai',
  ],
  LUNCH: [
    'Lunch time! Bhook lagi hai',
    'Aaj tiffin mein kya laya hai?',
    'Chalo cafeteria, garam kar lete hain',
    '1 baj gaye, break banta hai!',
    'Bhai thoda aachar pass karna',
  ],
  POOL: [
    'Nice shot yaar! 🎱',
    'Ye 8-ball mera hai!',
    'Arre thoda sa reh gaya...',
    'Aaj main jeetne wala hoon',
    'Clean break! Dekhte hain next shot',
  ],
  CHAT_GROUP: [
    'Weekend plan kya hai bhai?',
    'Sprint ka kaam almost done hai',
    'Naya UI kaafi mast lag raha hai!',
    'Ye PR review kar dena plz',
    'Kal standup mein demo denge',
    'Deploy ke baad momos khayenge!',
  ],
  STUCK: [
    'Arre yaar, build toot gaya!',
    'Ye undefined kahan se aa raha hai?',
    'Koi 2 min dekh lo ye error...',
    'Local pe chal raha tha bhai!',
    'Logs check kar raha hoon...',
  ],
  DONE: [
    'Done! Build passed ✓',
    'Boom! Zero errors 🚀',
    'PR raise kar di, check kar lena',
    'Fix ho gaya bhai!',
    'Smooth deploy! Ready to ship',
  ],
  LOUNGE: [
    'Thoda relax karte hain sofa pe',
    'Back stretch zaroori hai',
    'Coding marathon chal raha hai aaj',
  ],
  WALK: [
    'Thoda ghoom ke aata hoon',
    '100 steps poore kar raha hoon',
    'Fresh mind se debug karunga',
  ],
};

export function pickHinglishLine(state) {
  const pool = HINGLISH_LINES[state] || HINGLISH_LINES.CHAT_GROUP;
  if (!pool || pool.length === 0) return '';
  return pool[Math.floor(Math.random() * pool.length)];
}
