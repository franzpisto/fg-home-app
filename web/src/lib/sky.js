// Paesaggio: stessi colori della tile meteo di franzpisto.com, secondo il sole vero e il cielo
import { sunEl, sunTimes } from './format.js';

const DAY = { s1: '#7DB9E3', s2: '#D7ECF7', cloud: '#FFFFFF', alps: '#A9BDD1', cap: '#F4F7FA', far: '#86A97E', lake: '#5F9FCB', near: '#5E8C4A', tree: '#3F6E36', vine: '#48713A', wall: '#F2EEE6', led: '#A87C55', ledt: '#C99B70' };
const P = {
  day: DAY,
  dawn: { ...DAY, s1: '#34416F', s2: '#F2B39A', cloud: '#E9B7AE', alps: '#7A7FA3', cap: '#F6D3C8', far: '#4A6359', lake: '#5B6894', near: '#3D5A43', tree: '#2C4632', vine: '#3A5640', wall: '#D9CFCB', led: '#75563F', ledt: '#95735A' },
  morning: { ...DAY, s1: '#86BFE6', s2: '#FCE6BC', cloud: '#FFF5E6', alps: '#AEBFD3', cap: '#FFF4E2', far: '#84A87A', lake: '#6AA6CF' },
  golden: { ...DAY, s1: '#6FA6D6', s2: '#F9CF92', cloud: '#FCE3C4', alps: '#B2A9BF', cap: '#FBDDBD', far: '#8C9F64', lake: '#6C95C0', near: '#6A8640', tree: '#4C6A2E' },
  dusk: { ...DAY, s1: '#27325F', s2: '#EE8A5C', cloud: '#D58E86', alps: '#625F86', cap: '#F1AE92', far: '#3A4B47', lake: '#4A5888', near: '#314B37', tree: '#233826', vine: '#2E4734', wall: '#A9A3AE', led: '#694B39', ledt: '#8B674F' },
  night: { ...DAY, s1: '#0D1830', s2: '#23365A', cloud: '#34405A', alps: '#33415C', cap: '#8C9AB2', far: '#1E3029', lake: '#182B47', near: '#1C3324', tree: '#132619', vine: '#2A4532', wall: '#5C6470', led: '#4A392E', ledt: '#665040' },
};
const OVER = { s1: '#98A6B2', s2: '#D2D8DC', cloud: '#C2CAD0', alps: '#A4B0BB', cap: '#D5DBE0', far: '#7A9676', lake: '#7393A7', near: '#557C47', tree: '#3F6A38', wall: '#E6E3DD', led: '#8F6C4E', ledt: '#B08A68' };
const LOW = { s1: '#4A5263', s2: '#9A8F92', cloud: '#7F8290', alps: '#737C8E', cap: '#B5B6BE', far: '#4C5F55', lake: '#5D6B80', near: '#3E5743' }; // coperto all'alba o al tramonto
const NIGHTC = { s1: '#161D28', s2: '#2B3644', cloud: '#2F3946' };
const RAIN = { s1: '#7F8D99', s2: '#B9C2C9', cloud: '#9AA5AE', alps: '#9EA9B3', cap: '#C9D0D6', far: '#6E8A6C', lake: '#6F8796', near: '#4F7642' };
const SNOW = { s1: '#AEBBC6', s2: '#E3E8EC', cloud: '#D7DEE4', alps: '#DDE4EA', cap: '#FFFFFF', far: '#DCE3E7', lake: '#7F98A8', near: '#CFD8DD', tree: '#6E8B78', vine: '#B7C3CA' };
const FOG = { s1: '#C7CBCC', s2: '#E3E4E2', alps: '#DADCDB', cap: '#E6E7E5', far: '#BFC6BE', lake: '#AEB9BE', cloud: '#E2E3E1', near: '#8FA58A', tree: '#7B927B', vine: '#819779', wall: '#E3E1DB' };

/** { light, kind, frac, el, c }: momento del giorno, cielo, percorso del sole 0..1, altezza in gradi, colori */
export function skyView(t, word, wet) {
  const el = sunEl(t), { rise, set } = sunTimes(t), frac = Math.min(1, Math.max(0, (t - rise) / (set - rise))), am = frac < .5;
  const light = el < -5 ? 'night' : el < 2.5 ? (am ? 'dawn' : 'dusk') : el < 9 ? (am ? 'morning' : 'golden') : 'day';
  const kind = /Neve/.test(word) ? 'snow' : wet || /Pioggia|Pioviggine|Rovesci|Temporale/.test(word) ? 'rain' : /Nebbia/.test(word) ? 'fog' : /Coperto/.test(word) ? 'over' : /Velato|Poco/.test(word) ? 'partly' : 'clear';
  const n = light === 'night', edge = light === 'dawn' || light === 'dusk';
  const over = kind === 'clear' || kind === 'partly' ? {} : n ? NIGHTC : edge ? LOW : kind === 'over' ? OVER : kind === 'rain' ? RAIN : kind === 'snow' ? SNOW : FOG;
  return { light, kind, frac, el, night: n, c: { ...P[light], ...over } };
}
