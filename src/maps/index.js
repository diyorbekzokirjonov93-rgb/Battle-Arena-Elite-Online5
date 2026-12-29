import { industrial } from './industrial.js';
import { desert } from './desert.js';
import { forest } from './forest.js';
import { ruins } from './ruins.js';
import { base } from './base.js';
export const MAPS = {
  base: { title: 'Harbiy baza', desc: 'Katta ochiq xarita', build: base, zombie: true },
  ruins: { title: 'Tashlandiq hudud', desc: 'Zombi xaritasi', build: ruins, zombie: true },
  industrial: { title: 'Sanoat bazasi', desc: 'Omborlar, konteynerlar, metall platformalar va yopiq yo‘laklar', build: industrial },
  desert: { title: 'Cho‘l forposti', desc: 'Tadqiqot markazi, ochiq maydonlar, beton to‘siqlar, quyosh panellari', build: desert },
  forest: { title: 'O‘rmon lageri', desc: 'Zich qarag‘ayzor, yog‘och uylar, kuzatuv maydonchalari, gulxan', build: forest },
};
