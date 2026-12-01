/**
 * Generates the marketing screenshots in public/screenshots/ from SVG mockups
 * (rendered at 2x with sharp). Run: npm run shots
 *
 * These are stylised product shots of the actual UI (group page, balances,
 * wrapped) — regenerate after major UI changes.
 */
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/screenshots/', import.meta.url));
mkdirSync(OUT, { recursive: true });

const W = 1170, H = 2532; // iPhone-ish 3x-ish canvas
const BG_DARK = '#0B0B0F';
const CARD = '#1C1C1E';
const TXT = '#FFFFFF';
const MUT = '#8E8E93';
const BLUE = '#0A84FF';
const GREEN = '#30D158';
const RED = '#FF453A';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function phoneFrame(inner, label) {
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="scr" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#101014"/><stop offset="1" stop-color="${BG_DARK}"/>
    </linearGradient>
    <clipPath id="screen"><rect x="40" y="40" width="${W - 80}" height="${H - 80}" rx="72"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" rx="110" fill="#2C2C2E"/>
  <rect x="40" y="40" width="${W - 80}" height="${H - 80}" rx="72" fill="url(#scr)"/>
  <g clip-path="url(#screen)">${inner}</g>
  <rect x="${W / 2 - 160}" y="62" width="320" height="44" rx="22" fill="#000"/>
  <text x="${W / 2}" y="92" text-anchor="middle" font-family="system-ui" font-size="26" font-weight="700" fill="${TXT}">9:41</text>
</svg>`;
}

function row(y, icon, title, sub, amount, amountColor = TXT, badge = '') {
  return `<g>
    <rect x="90" y="${y}" width="${W - 180}" height="132" rx="36" fill="${CARD}"/>
    <rect x="118" y="${y + 28}" width="76" height="76" rx="22" fill="${icon.bg}"/>
    <text x="156" y="${y + 78}" text-anchor="middle" font-size="38">${icon.emoji}</text>
    <text x="222" y="${y + 62}" font-family="system-ui" font-size="32" font-weight="650" fill="${TXT}">${esc(title)}</text>
    <text x="222" y="${y + 100}" font-family="system-ui" font-size="24" fill="${MUT}">${esc(sub)}</text>
    ${badge ? `<rect x="${W - 330}" y="${y + 30}" width="150" height="40" rx="20" fill="${badge.bg}"/><text x="${W - 255}" y="${y + 57}" text-anchor="middle" font-family="system-ui" font-size="20" font-weight="700" fill="${badge.fg}">${esc(badge.text)}</text>` : ''}
    <text x="${W - 118}" y="${y + 82}" text-anchor="end" font-family="system-ui" font-size="32" font-weight="700" fill="${amountColor}">${esc(amount)}</text>
  </g>`;
}

const nav = (title) => `<text x="${W / 2}" y="210" text-anchor="middle" font-family="system-ui" font-size="64" font-weight="800" fill="${TXT}">${esc(title)}</text>`;

const tabbar = (active) => {
  const items = [['Expenses', 0], ['Balances', 1], ['Charts', 2], ['Members', 3]];
  const y = H - 190;
  let x = 90;
  const per = (W - 180) / 4;
  return `<rect x="90" y="${y - 30}" width="${W - 180}" height="150" rx="40" fill="${CARD}"/>` + items.map(([label, i]) => {
    const cx = x + per * i + per / 2;
    return `<circle cx="${cx}" cy="${y + 22}" r="10" fill="${i === active ? BLUE : MUT}"/>
      <text x="${cx}" y="${y + 78}" text-anchor="middle" font-family="system-ui" font-size="22" font-weight="${i === active ? 700 : 500}" fill="${i === active ? BLUE : MUT}">${label}</text>`;
  }).join('');
};

// --- shot 1: group expense list ---
const groupShot = phoneFrame(`
  ${nav('Goa Trip')}
  <text x="90" y="262" font-family="system-ui" font-size="26" fill="${MUT}">2 members · INR · trip with Sam</text>
  <g>
    <rect x="90" y="310" width="${(W - 210) / 3}" height="150" rx="32" fill="${CARD}"/>
    <rect x="90" y="310" width="${(W - 210) / 3}" height="150" rx="32" fill="none"/>
    <text x="${90 + ((W - 210) / 3) / 2}" y="375" text-anchor="middle" font-family="system-ui" font-size="36" font-weight="800" fill="${TXT}">₹10,092</text>
    <text x="${90 + ((W - 210) / 3) / 2}" y="415" text-anchor="middle" font-family="system-ui" font-size="22" fill="${MUT}">Total spent</text>
    <rect x="${100 + (W - 210) / 3}" y="310" width="${(W - 210) / 3}" height="150" rx="32" fill="${CARD}"/>
    <text x="${100 + (W - 210) / 3 + ((W - 210) / 3) / 2}" y="375" text-anchor="middle" font-family="system-ui" font-size="36" font-weight="800" fill="${TXT}">₹5,046</text>
    <text x="${100 + (W - 210) / 3 + ((W - 210) / 3) / 2}" y="415" text-anchor="middle" font-family="system-ui" font-size="22" fill="${MUT}">Per person</text>
    <rect x="${110 + 2 * (W - 210) / 3}" y="310" width="${(W - 210) / 3}" height="150" rx="32" fill="${CARD}"/>
    <text x="${110 + 2 * (W - 210) / 3 + ((W - 210) / 3) / 2}" y="375" text-anchor="middle" font-family="system-ui" font-size="36" font-weight="800" fill="${TXT}">2</text>
    <text x="${110 + 2 * (W - 210) / 3 + ((W - 210) / 3) / 2}" y="415" text-anchor="middle" font-family="system-ui" font-size="22" fill="${MUT}">Expenses</text>
  </g>
  ${row(500, { emoji: '🍜', bg: '#5E3A1E' }, 'Dinner at beach shack', 'Araan paid · 2h ago · Food & Drinks', '₹1,200')}
  ${row(660, { emoji: '🛺', bg: '#1E3A5E' }, 'Taxi to airport', 'Sam paid · 5h ago · Transport · #goa', '₹450', TXT, { text: 'PINNED', bg: '#0A84FF33', fg: BLUE })}
  ${row(820, { emoji: '🏨', bg: '#1E5E3A' }, 'Hotel in USD', 'Araan paid · yesterday · Accommodation', '$120')}
  ${row(980, { emoji: '🍕', bg: '#5E1E2E' }, 'Pizza night', 'Araan paid · yesterday · #goa', '₹890')}
  ${tabbar(0)}
`, 'group');

// --- shot 2: balances ---
const balancesShot = phoneFrame(`
  ${nav('Balances')}
  <rect x="90" y="300" width="${W - 180}" height="240" rx="36" fill="${CARD}"/>
  <text x="120" y="352" font-family="system-ui" font-size="26" font-weight="700" fill="${MUT}">NET BALANCE</text>
  <circle cx="140" cy="420" r="34" fill="#5E5CE6"/><text x="140" y="432" text-anchor="middle" font-size="30" font-weight="700" fill="#fff" font-family="system-ui">A</text>
  <text x="196" y="412" font-family="system-ui" font-size="30" font-weight="650" fill="${TXT}">Araan</text>
  <text x="196" y="448" font-family="system-ui" font-size="22" fill="${MUT}">paid ₹1,690 · share ₹1,020</text>
  <text x="${W - 120}" y="430" text-anchor="end" font-family="system-ui" font-size="34" font-weight="800" fill="${GREEN}">+₹670</text>
  <circle cx="140" cy="500" r="34" fill="#FF9F0A"/><text x="140" y="512" text-anchor="middle" font-size="30" font-weight="700" fill="#fff" font-family="system-ui">S</text>
  <text x="196" y="492" font-family="system-ui" font-size="30" font-weight="650" fill="${TXT}">Sam</text>
  <text x="196" y="528" font-family="system-ui" font-size="22" fill="${MUT}">paid ₹450 · share ₹1,020</text>
  <text x="${W - 120}" y="510" text-anchor="end" font-family="system-ui" font-size="34" font-weight="800" fill="${RED}">−₹670</text>
  <rect x="90" y="580" width="${W - 180}" height="210" rx="36" fill="${CARD}"/>
  <text x="120" y="632" font-family="system-ui" font-size="26" font-weight="700" fill="${MUT}">SETTLE UP</text>
  <circle cx="140" cy="700" r="30" fill="#FF9F0A"/><text x="140" y="710" text-anchor="middle" font-size="26" font-weight="700" fill="#fff" font-family="system-ui">S</text>
  <text x="190" y="692" font-family="system-ui" font-size="28" fill="${TXT}"><tspan font-weight="700">Sam</tspan><tspan fill="${MUT}"> pays </tspan><tspan font-weight="700">Araan</tspan></text>
  <text x="190" y="726" font-family="system-ui" font-size="22" fill="${MUT}">one tap — UPI deep-link ready</text>
  <text x="${W - 120}" y="712" text-anchor="end" font-family="system-ui" font-size="32" font-weight="800" fill="${BLUE}">₹670</text>
  <rect x="${W - 320}" y="740" width="200" height="34" rx="17" fill="#30D15833"/>
  <text x="${W - 220}" y="763" text-anchor="middle" font-family="system-ui" font-size="20" font-weight="700" fill="${GREEN}">UPI</text>
  ${tabbar(1)}
`, 'balances');

// --- shot 3: wrapped ---
const wrappedShot = phoneFrame(`
  ${nav('2026 Wrapped')}
  <text x="90" y="262" font-family="system-ui" font-size="26" fill="${MUT}">Everything you split this year</text>
  <g>
    <rect x="90" y="310" width="${(W - 210) / 3}" height="150" rx="32" fill="${CARD}"/>
    <text x="${90 + ((W - 210) / 3) / 2}" y="375" text-anchor="middle" font-family="system-ui" font-size="40" font-weight="800" fill="${BLUE}">6</text>
    <text x="${90 + ((W - 210) / 3) / 2}" y="415" text-anchor="middle" font-family="system-ui" font-size="22" fill="${MUT}">Expenses</text>
    <rect x="${100 + (W - 210) / 3}" y="310" width="${(W - 210) / 3}" height="150" rx="32" fill="${CARD}"/>
    <text x="${100 + (W - 210) / 3 + ((W - 210) / 3) / 2}" y="375" text-anchor="middle" font-family="system-ui" font-size="40" font-weight="800" fill="#BF5AF2">8</text>
    <text x="${100 + (W - 210) / 3 + ((W - 210) / 3) / 2}" y="415" text-anchor="middle" font-family="system-ui" font-size="22" fill="${MUT}">Groups</text>
    <rect x="${110 + 2 * (W - 210) / 3}" y="310" width="${(W - 210) / 3}" height="150" rx="32" fill="${CARD}"/>
    <text x="${110 + 2 * (W - 210) / 3 + ((W - 210) / 3) / 2}" y="375" text-anchor="middle" font-family="system-ui" font-size="40" font-weight="800" fill="${GREEN}">3</text>
    <text x="${110 + 2 * (W - 210) / 3 + ((W - 210) / 3) / 2}" y="415" text-anchor="middle" font-family="system-ui" font-size="22" fill="${MUT}">Payments</text>
  </g>
  <rect x="90" y="500" width="${W - 180}" height="330" rx="36" fill="${CARD}"/>
  <text x="120" y="552" font-family="system-ui" font-size="26" font-weight="700" fill="${MUT}">TOP TAGS</text>
  <g font-family="system-ui" font-size="26" font-weight="700">
    <rect x="120" y="580" width="150" height="52" rx="26" fill="#0A84FF22"/><text x="195" y="615" text-anchor="middle" fill="${BLUE}">#goa</text>
    <rect x="286" y="580" width="170" height="52" rx="26" fill="#FF9F0A22"/><text x="371" y="615" text-anchor="middle" fill="#FF9F0A">#work</text>
    <rect x="472" y="580" width="170" height="52" rx="26" fill="#BF5AF222"/><text x="557" y="615" text-anchor="middle" fill="#BF5AF2">#rent</text>
    <rect x="120" y="648" width="200" height="52" rx="26" fill="#30D15822"/><text x="220" y="683" text-anchor="middle" fill="${GREEN}">#dinner</text>
    <rect x="336" y="648" width="180" height="52" rx="26" fill="#FF453A22"/><text x="426" y="683" text-anchor="middle" fill="#FF453A">#trip</text>
  </g>
  <text x="120" y="780" font-family="system-ui" font-size="24" fill="${MUT}">Biggest: Hotel in USD · $120</text>
  <rect x="90" y="870" width="${W - 180}" height="120" rx="36" fill="${BLUE}"/>
  <text x="${W / 2}" y="942" text-anchor="middle" font-family="system-ui" font-size="32" font-weight="800" fill="#fff">Copy my Wrapped</text>
`, 'wrapped');

const shots = [
  ['group', groupShot],
  ['balances', balancesShot],
  ['wrapped', wrappedShot],
];

for (const [name, svg] of shots) {
  writeFileSync(`${OUT}${name}.svg`, svg);
  await sharp(Buffer.from(svg)).png({ quality: 92 }).toFile(`${OUT}${name}.png`);
  console.log('wrote', name + '.png');
}
console.log('done → public/screenshots/');
