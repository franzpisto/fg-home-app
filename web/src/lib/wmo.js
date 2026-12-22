// Codici meteo WMO -> parola e icona
export function wmo(c, day = true) {
  if (c === null || c === undefined) return { txt: '—', icon: 'cloud' };
  if (c === 0) return { txt: 'Sereno', icon: day ? 'sun' : 'moon' };
  if (c <= 2) return { txt: 'Poco nuvoloso', icon: day ? 'cloudsun' : 'cloud' };
  if (c === 3) return { txt: 'Coperto', icon: 'cloud' };
  if (c <= 48) return { txt: 'Nebbia', icon: 'fog' };
  if (c <= 57) return { txt: 'Pioviggine', icon: 'rain' };
  if (c <= 67) return { txt: 'Pioggia', icon: 'rain' };
  if (c <= 69) return { txt: 'Acquaneve', icon: 'snow' };
  if (c <= 77) return { txt: 'Neve', icon: 'snow' };
  if (c <= 82) return { txt: 'Rovesci', icon: 'rain' };
  if (c <= 86) return { txt: 'Neve', icon: 'snow' };
  return { txt: 'Temporale', icon: 'storm' };
}

/** Fase lunare: età 0..1 (0 = nuova, .5 = piena), nome, parte illuminata, giorni alla prossima piena/nuova */
export function moon(t = Date.now()) {
  const syn = 29.530588853, age = ((((t - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % syn) + syn) % syn, p = age / syn;
  const names = ['Luna nuova', 'Luna crescente', 'Primo quarto', 'Gibbosa crescente', 'Luna piena', 'Gibbosa calante', 'Ultimo quarto', 'Luna calante'];
  return { p, name: names[Math.round(p * 8) % 8], lit: (1 - Math.cos(2 * Math.PI * p)) / 2, full: Math.round((((0.5 - p) + 1) % 1) * syn), fresh: Math.round(((1 - p) % 1) * syn) };
}
/** Zona illuminata del disco (raggio r, centro r,r) */
export function moonPath(p, r) {
  const k = Math.cos(2 * Math.PI * p), rx = Math.abs(k) * r, wax = p < 0.5;
  return `M${r} 0A${r} ${r} 0 0 ${wax ? 1 : 0} ${r} ${2 * r}A${rx} ${r} 0 0 ${(k > 0) === wax ? 0 : 1} ${r} 0z`;
}
export const aqi = (v) => (v <= 20 ? ['buona', '#30A14E'] : v <= 40 ? ['discreta', '#B59B00'] : v <= 60 ? ['moderata', '#D97A00'] : v <= 80 ? ['scarsa', '#D13B2A'] : v <= 100 ? ['pessima', '#8E2F6B'] : ['estremamente scarsa', '#6B1F2E']);
