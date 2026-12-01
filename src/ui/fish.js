// Eigene Tusche-Linienzeichnungen (Inline-SVG, frei gezeichnet, keine Vorlagen).
// Gattungstypische Grundformen; viewBox 160×70, stroke = currentColor.
const TAIL = 'M134 32 L151 20 C146 30 146 42 151 53 L134 42';

const F = {
  salmonide: `
    <path d="M12 36 C22 26 48 20 78 21 C100 22 118 27 134 32 L134 42 C118 46 100 50 78 50 C48 50 22 45 12 36 Z"/>
    <path d="${TAIL}"/>
    <path d="M66 21 L73 9 C80 10 88 14 92 22"/>
    <path d="M112 27 C114 22 120 22 121 28"/>
    <path d="M38 44 C42 52 50 55 52 48"/><path d="M80 50 C82 57 88 59 92 50"/><path d="M104 48 C106 55 112 57 116 46"/>
    <path d="M32 28 C36 34 36 40 32 46"/><path d="M12 36 L20 38"/>
    <path d="M36 36 C62 35 100 36 132 37" stroke-dasharray="2 3" opacity=".6"/>
    <g opacity=".75"><circle cx="50" cy="28" r="1.2"/><circle cx="62" cy="26" r="1.2"/><circle cx="84" cy="27" r="1.2"/><circle cx="98" cy="29" r="1.2"/><circle cx="56" cy="41" r="1.2"/><circle cx="74" cy="43" r="1.2"/><circle cx="92" cy="41" r="1.2"/></g>
    <circle cx="22" cy="33" r="2.2"/>`,
  felchen: `
    <path d="M16 37 C24 30 46 25 76 25 C102 25 120 29 134 33 L134 41 C120 45 102 48 76 48 C46 48 24 44 16 37 Z"/>
    <path d="M134 33 L152 19 C147 29 141 35 141 37 C141 39 147 45 152 55 L134 41"/>
    <path d="M64 25 L70 12 C76 13 82 17 84 25"/><path d="M112 29 C114 25 119 25 120 30"/>
    <path d="M38 43 C41 50 47 52 49 46"/><path d="M80 48 C82 54 87 56 90 48"/><path d="M104 46 C106 52 111 53 114 44"/>
    <path d="M32 31 C35 35 35 40 32 44"/>
    <path d="M36 37 L132 37" stroke-dasharray="2 3" opacity=".6"/>
    <circle cx="24" cy="35" r="2.4"/>`,
  hecht: `
    <path d="M6 38 C10 33 24 30 40 29 C80 27 110 29 134 32 L134 42 C110 46 80 48 40 46 C24 45 12 43 6 40 Z"/>
    <path d="${TAIL}"/>
    <path d="M6 38.5 L26 37.5"/>
    <path d="M106 29 L112 18 C118 18 124 22 128 30"/><path d="M106 46 C110 55 118 56 126 43"/>
    <path d="M38 44 C40 51 46 53 48 47"/><path d="M78 47 C80 54 86 55 88 47"/>
    <path d="M44 31 C48 36 48 41 44 45"/>
    <g opacity=".7"><path d="M58 34 c3 -2 6 2 9 0"/><path d="M76 33 c3 -2 6 2 9 0"/><path d="M94 34 c3 -2 6 2 9 0"/><path d="M66 40 c3 -2 6 2 9 0"/><path d="M86 40 c3 -2 6 2 9 0"/></g>
    <circle cx="33" cy="33" r="2"/>`,
  barsch: `
    <path d="M12 38 C20 26 44 16 72 17 C100 18 120 26 134 32 L134 42 C120 47 100 52 72 52 C44 52 22 48 12 38 Z"/>
    <path d="${TAIL}"/>
    <path d="M50 18 L52 6 L57 17 L61 5 L65 17 L69 6 L73 17 L77 8 L82 18"/>
    <path d="M88 19 C92 10 104 12 112 24"/>
    <path d="M40 46 C43 54 50 56 52 49"/><path d="M66 52 C68 59 74 60 76 52"/><path d="M100 50 C102 57 109 58 113 47"/>
    <path d="M30 27 C34 33 34 41 30 47"/><path d="M12 38 L19 40"/>
    <g opacity=".55"><path d="M58 20 L56 50"/><path d="M74 18 L74 51"/><path d="M90 20 L92 50"/><path d="M106 24 L108 47"/></g>
    <circle cx="22" cy="34" r="2.4"/>`,
  karpfen: `
    <path d="M14 38 C22 22 50 12 80 13 C106 14 124 24 134 32 L134 42 C124 50 106 58 80 58 C50 58 22 52 14 38 Z"/>
    <path d="${TAIL}"/>
    <path d="M60 14 L64 4 C80 4 100 8 112 19"/>
    <path d="M40 48 C43 56 50 58 52 51"/><path d="M76 57 C78 64 84 65 86 57"/><path d="M104 54 C106 61 112 61 115 50"/>
    <path d="M34 24 C39 32 39 44 34 52"/>
    <path d="M15 40 C12 45 14 49 18 48"/>
    <g opacity=".55"><path d="M52 28 a5 5 0 0 1 0 9"/><path d="M64 26 a5 5 0 0 1 0 9"/><path d="M76 25 a5 5 0 0 1 0 9"/><path d="M88 26 a5 5 0 0 1 0 9"/><path d="M100 28 a5 5 0 0 1 0 9"/><path d="M58 38 a5 5 0 0 1 0 9"/><path d="M70 38 a5 5 0 0 1 0 9"/><path d="M82 38 a5 5 0 0 1 0 9"/><path d="M94 38 a5 5 0 0 1 0 9"/><path d="M110 33 a4 4 0 0 1 0 8"/></g>
    <circle cx="25" cy="33" r="2.4"/>`,
  weissfisch: `
    <path d="M14 37 C22 26 46 19 76 19 C102 19 120 27 134 32 L134 42 C120 47 102 53 76 53 C46 53 22 48 14 37 Z"/>
    <path d="${TAIL}"/>
    <path d="M70 19 L76 7 C82 8 90 13 94 21"/>
    <path d="M38 45 C41 53 48 55 50 48"/><path d="M76 53 C78 60 84 61 86 53"/><path d="M100 50 C103 58 110 58 113 46"/>
    <path d="M32 27 C36 33 36 41 32 47"/>
    <path d="M36 37 C62 36 100 37 132 37" stroke-dasharray="2 3" opacity=".6"/>
    <circle cx="24" cy="34" r="2.6"/>`,
  truesche: `
    <path d="M8 38 C14 30 28 28 44 29 C80 30 112 31 136 34 L136 42 C112 45 80 47 44 47 C28 47 14 45 8 38 Z"/>
    <path d="M136 34 C146 30 154 34 154 38 C154 43 146 46 136 42"/>
    <path d="M50 29 C52 22 60 22 64 30"/><path d="M70 30 C74 24 120 24 132 34"/><path d="M70 46 C74 52 120 52 132 42"/>
    <path d="M32 44 C34 50 40 52 42 46"/>
    <path d="M9 40 C8 45 10 47 13 46"/>
    <path d="M30 31 C33 35 33 40 30 44"/>
    <circle cx="18" cy="35" r="2"/>`,
  aal: `
    <path d="M8 36 C20 28 40 30 58 36 C78 43 98 46 118 40 C132 36 142 32 152 34"/>
    <path d="M10 40 C22 36 40 38 58 43 C78 49 98 52 118 46 C132 42 142 38 152 34"/>
    <path d="M70 41 C84 38 102 40 118 37 C134 33 146 31 152 34" opacity=".6"/>
    <path d="M28 38 C30 42 34 43 35 40"/>
    <circle cx="16" cy="36" r="1.6"/>`,
  wels: `
    <path d="M6 40 C8 30 22 26 40 27 C72 28 106 31 134 34 L134 42 C106 47 72 50 40 50 C22 50 8 48 6 40 Z"/>
    <path d="M134 34 C144 30 152 32 152 38 C152 44 144 46 134 42"/>
    <path d="M52 27 L56 18 C60 18 63 22 64 28"/>
    <path d="M62 49 C80 56 116 55 132 42"/>
    <path d="M36 46 C38 52 44 54 46 48"/>
    <path d="M8 37 C2 30 2 22 10 18"/><path d="M8 43 C4 48 6 54 12 55"/><path d="M12 44 C10 49 12 52 16 52"/>
    <path d="M30 30 C33 36 33 42 30 47"/>
    <circle cx="18" cy="35" r="1.8"/>`,
};

export function fishSvg(kind = 'weissfisch', cls = 'fish', label = null) {
  const body = F[kind] || F.weissfisch;
  const a = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="${cls}" viewBox="0 0 160 70" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ${a}>${body}</svg>`;
}
