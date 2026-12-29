// Saved player profile: nickname, virtual coins, statistics, owned and equipped items.
const KEY = 'bae-profile';
export const WEAPONS = [
  { id: 'std', cat: 'Avtomat', name: 'Impuls AR', price: 0, mag: 20, reload: 1.5, gap: 0.2, body: 20, head: 34 },
  { id: 'pistol', cat: 'To‘pponcha', name: 'Uchqun P', price: 150, mag: 12, reload: 0.9, gap: 0.24, body: 19, head: 34 },
  { id: 'mg', cat: 'Pulemyot', name: 'Bo‘ron MG', price: 600, mag: 45, reload: 2.8, gap: 0.13, body: 14, head: 24 },
  { id: 'sniper', cat: 'Snayper', name: 'Lochin SR', price: 900, mag: 5, reload: 2.4, gap: 0.9, body: 60, head: 100 },
  { id: 'shotgun', cat: 'Shotgun', name: 'Momaqaldiroq SG', price: 500, mag: 6, reload: 2.2, gap: 0.8, body: 70, head: 90, range: 14, spread: 2 },
  { id: 'melee', cat: 'Yaqin jang', name: 'Energiya tig‘i', price: 200, mag: 99, reload: 0.1, gap: 0.5, body: 55, head: 80, range: 2.5 },
];
export const SKINS = [
  { id: 'classic', name: 'Classic', price: 0 },
  { id: 'desert', name: 'Desert', price: 100, main: 0xc2a06a, glow: 0xffd27a },
  { id: 'forest', name: 'Forest', price: 100, main: 0x3f6b3a, glow: 0x8dff7a },
  { id: 'neon', name: 'Neon', price: 300, main: 0x20103a, glow: 0xff3df2 },
  { id: 'gold', name: 'Gold', price: 800, main: 0xd4a017, glow: 0xffe066 },
  { id: 'military', name: 'Military', price: 200, glow: 0x9fb46a },
  { id: 'urban', name: 'Urban', price: 250, glow: 0xb9c4d6 },
  { id: 'epic', name: 'Epic', price: 1000, glow: 0x9b4dff },
  { id: 'legendary', name: 'Legendary', price: 1500, glow: 0xff5a1f },
];
const fresh = () => ({ nick: '', coins: 0, wins: 0, elims: 0, matches: 0, owned: ['std', 'classic'], weapon: 'std', skins: {} });
export const profile = fresh();
try { Object.assign(profile, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* no storage */ }
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* ignore */ } };
export function setNick(v) {
  const n = String(v).trim();
  if (!/^[\p{L}\p{N}_ ‘’']{3,16}$/u.test(n) || /'/.test(n)) return false;
  profile.nick = n; persist(); return true;
}
export const weapon = () => WEAPONS.find(w => w.id === profile.weapon) || WEAPONS[0];
export const skin = () => SKINS.find(s => s.id === profile.skins[profile.weapon]) || SKINS[0];
export const OUTFITS = [{ id: 'team', name: 'Jamoa formasi', price: 0 }, { id: 'camo', name: 'Harbiy forma', price: 200, main: 0x4b5d32 }, { id: 'urban', name: 'Shahar kurtkasi', price: 300, main: 0x555c66 }, { id: 'black', name: 'Maxsus to‘plam', price: 700, main: 0x15171c }, { id: 'arctic', name: 'Qutb maxsus skini', price: 900, main: 0xdde6ea }, { id: 'crimson', name: 'Qirmizi elita skini', price: 1200, main: 0x8c1c2b }];
export const outfit = () => OUTFITS.find(o => o.id === profile.outfit) || OUTFITS[0];
export function wear(id) {
  const o = OUTFITS.find(x => x.id === id); if (!o) return false;
  if (o.price && !profile.owned.includes('o:' + id)) { if (profile.coins < o.price) return false; profile.coins -= o.price; profile.owned.push('o:' + id); }
  profile.outfit = id; persist(); return true;
}
export function record(mode, value) {
  (profile.records ||= []).push({ nick: profile.nick, mode, value }); profile.records.sort((a, b) => b.value - a.value); profile.records.splice(30); persist();
}
// Skins are bought per weapon; owned key is "weapon:skin" (classic is always free).
const key = (id, w) => w ? `${w}:${id}` : id;
export const owns = (id, w) => id === 'classic' || profile.owned.includes(key(id, w));
export function buy(id, w) {
  const item = (w ? SKINS : WEAPONS).find(x => x.id === id);
  if (!item || owns(id, w) || (w && !owns(w)) || profile.coins < item.price) return false;
  profile.coins -= item.price; profile.owned.push(key(id, w)); persist(); return true;
}
export function equip(id, w) {
  if (!owns(id, w)) return false;
  if (w) profile.skins[w] = id; else profile.weapon = id;
  persist(); return true;
}
export function rewardElim(streak) {
  const c = 20 + Math.min(streak - 1, 5) * 10;
  profile.coins += c; profile.earned = (profile.earned || 0) + c; profile.elims++; persist(); return c;
}
export function rewardMatch(match, won) {
  if (match.paid) return 0;
  match.paid = true;
  const c = won ? 150 : 40;
  profile.coins += c; profile.earned = (profile.earned || 0) + c; profile.matches++; if (won) profile.wins++; else profile.losses = (profile.losses || 0) + 1; persist(); return c;
}

export const GEAR = [['hat','Harbiy kaska',150,0x4b5d32],['hat','Qizil beret',250,0xa01e2c],['mask','Taktik niqob',200,0x16181d],['glasses','Ko‘zoynak',150,0x111111],['gloves','Jangovar qo‘lqop',120,0x2b2118],['boots','Armiya etigi',180,0x3a2a1a]].map(([slot, name, price, color], i) => ({ id: 'g' + i, slot, name, price, color }));
export const gearColors = () => Object.fromEntries(GEAR.filter(x => profile.gear?.[x.slot] === x.id).map(x => [x.slot, x.color]));
export function toggleGear(id) {
  const x = GEAR.find(x => x.id === id); if (!x) return false;
  if (!profile.owned.includes(id)) { if (profile.coins < x.price) return false; profile.coins -= x.price; profile.owned.push(id); }
  const g = (profile.gear ||= {}); g[x.slot] = g[x.slot] === id ? null : id; persist(); return true;
}
export function buyNade() { if (profile.coins < 50) return false; profile.coins -= 50; profile.nades = (profile.nades || 0) + 1; persist(); return true; }

[0xc2a06a, 0x3f6b3a, 0x20103a, 0xd4a017, 0x5d6b45, 0x6e7785, 0x4a1a80, 0xb32d0c].forEach((c, i) => { SKINS[i+1].gun = c; });
