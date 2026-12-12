// Cálculos do cartão de ponto (sem dependência do Firebase)
export const TIPOS = ['entrada', 'saida_janta', 'volta_janta', 'saida'];
export const NOMES = { entrada: 'Entrada', saida_janta: 'Saída p/ janta', volta_janta: 'Volta da janta', saida: 'Saída (ir embora)' };
export const CURTO = { entrada: 'Entrada', saida_janta: 'Saída janta', volta_janta: 'Volta janta', saida: 'Saída' };

export const pad = n => String(n).padStart(2, '0');
export const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const pD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const tmin = s => { const [h, m] = String(s || '00:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const hm = d => d ? pad(d.getHours()) + ':' + pad(d.getMinutes()) : '';
export const hmin = min => { const s = min < 0 ? '-' : ''; min = Math.abs(Math.round(min)); return s + Math.floor(min / 60) + 'h' + pad(min % 60); };
export const brl = v => (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const GERAL_PADRAO = { raio: 50, tol: 10, carga: 9633, pct: 50, pctFeriado: 100 };
/** carga horária mensal em minutos (padrão 160h33) -> divisor em horas para o valor da hora */
export const cargaMin = g => Number(g?.carga) > 0 ? Number(g.carga) : 9633;
export const divisorHoras = g => cargaMin(g) / 60;
/** bônus, prêmios e descontos lançados pelo RH no mês: u.lanc['m202612'] = [{ k, d, v }] */
export const LANC_TIPOS = { premio: ['Prêmio', 1], bonus: ['Bônus', 1], outroprov: ['Outro acréscimo', 1], consumo: ['Desconto de consumo', -1], outrodesc: ['Outro desconto', -1] };
export const lancChave = mes => 'm' + String(mes).replace('-', '');
export const lancDoMes = (u, mes) => (u?.lanc?.[lancChave(mes)] || []).filter(x => LANC_TIPOS[x.k] && Number(x.v) > 0);

// Feriados nacionais (o RH pode incluir os municipais e estaduais em Ajustes)
export const FERIADOS_NACIONAIS = [
  ['2026-01-01', 'Confraternização Universal'], ['2026-04-03', 'Sexta-feira Santa'], ['2026-04-21', 'Tiradentes'],
  ['2026-05-01', 'Dia do Trabalho'], ['2026-09-07', 'Independência'], ['2026-10-12', 'Nossa Senhora Aparecida'],
  ['2026-11-02', 'Finados'], ['2026-11-15', 'Proclamação da República'], ['2026-11-20', 'Consciência Negra'], ['2026-12-25', 'Natal'],
  ['2027-01-01', 'Confraternização Universal'], ['2027-03-26', 'Sexta-feira Santa'], ['2027-04-21', 'Tiradentes'],
  ['2027-05-01', 'Dia do Trabalho'], ['2027-09-07', 'Independência'], ['2027-10-12', 'Nossa Senhora Aparecida'],
  ['2027-11-02', 'Finados'], ['2027-11-15', 'Proclamação da República'], ['2027-11-20', 'Consciência Negra'], ['2027-12-25', 'Natal']
].map(([d, n]) => ({ d, n }));
export const listaFeriados = g => Array.isArray(g?.feriados) ? g.feriados : [];
export const feriadoDe = (g, dia) => listaFeriados(g).find(f => f.d === dia)?.n || null;

const toDate = v => !v ? null : v instanceof Date ? v : typeof v.toDate === 'function' ? v.toDate() : typeof v === 'number' ? new Date(v) : null;

/** Escala do funcionário num dia: horários previstos como Date */
export function escala(u, dia) {
  const d = pD(dia);
  const eMin = tmin(u.entrada || '17:00');
  let sMin = tmin(u.saida || '23:30');
  if (sMin <= eMin) sMin += 1440; // passa da meia-noite
  const interv = Number(u.intervalo) || 0;
  return {
    folga: (u.folgas || []).includes(d.getDay()),
    prevE: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, eMin),
    prevS: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, sMin),
    interv,
    jornada: sMin - eMin - interv
  };
}

/**
 * Calcula um dia. Regras:
 * - Atraso = chegada depois do horário + janta mais longa que o intervalo.
 * - Atraso e saída antes do horário são descontados; hora extra = tempo depois do horário de saída.
 * - Tolerância (CLT art. 58 §1º): variações de até X min no dia não contam.
 * - Falta: dia de trabalho, sem nenhuma marcação, depois do fim do expediente.
 * - Folga ou feriado trabalhado: todas as horas viram extra a 100%.
 */
export function calcDia(u, dia, reg, g, now = Date.now()) {
  const tol = Number(g.tol ?? 10);
  const es = escala(u, dia);
  const M = {};
  for (const t of TIPOS) M[t] = toDate(reg?.marcas?.[t]?.ts);
  const fer = feriadoDe(g, dia);
  const r = { dia, folga: es.folga, feriado: fer, M, trab: 0, atraso: 0, extra: 0, extra100: 0, desc: 0, falta: false, incompleto: false, andamento: false, abono: reg?.abono || null, ajuste: TIPOS.some(t => reg?.marcas?.[t]?.ajuste), status: '' };
  const temAlguma = TIPOS.some(t => M[t]);

  if (r.abono) { r.status = 'Abonado'; return r; }
  if (u.inicio && dia < u.inicio) { r.status = ''; r.antes = true; return r; }

  if (!temAlguma) {
    if (fer) { r.status = 'Feriado'; return r; }
    if (es.folga) { r.status = 'Folga'; return r; }
    if (now > es.prevS.getTime()) { r.falta = true; r.status = 'Falta'; }
    else r.status = now >= es.prevE.getTime() ? 'Não bateu ainda' : '';
    return r;
  }

  const { entrada: E, saida_janta: SJ, volta_janta: VJ, saida: S } = M;
  let ms = 0;
  if (E && SJ) ms += SJ - E;
  if (VJ && S) ms += S - VJ;
  if (E && S && !SJ && !VJ) ms = S - E;
  r.incompleto = !E || !S || (!!SJ !== !!VJ);
  // turno aberto agora (ainda trabalhando)
  if (r.incompleto && E && !S && now - E.getTime() < 16 * 3600e3) {
    const inicio = VJ || (!SJ ? E : null); // em janta não conta
    if (inicio) ms += now - inicio.getTime();
    r.andamento = true;
  }
  r.trab = Math.round(ms / 60000);

  if (es.folga || fer) {
    if (!r.incompleto) r.extra100 = r.trab;
    r.status = r.andamento ? 'Trabalhando' : r.incompleto ? 'Incompleto' : fer ? 'Trabalhou no feriado' : 'Trabalhou na folga';
    return r;
  }

  // atraso: chegou depois do horário + janta mais longa que o combinado
  let atraso = 0;
  if (E) atraso += Math.max(0, Math.round((E - es.prevE) / 60000));
  if (SJ && VJ) atraso += Math.max(0, Math.round((VJ - SJ) / 60000) - es.interv);
  // saiu antes do horário / ficou depois do horário (hora extra)
  const saiuAntes = S ? Math.max(0, Math.round((es.prevS - S) / 60000)) : 0;
  const extra = S ? Math.max(0, Math.round((S - es.prevS) / 60000)) : 0;
  // tolerância da CLT: até X min de variação no dia não conta nada
  if (r.incompleto && !S) { r.atraso = atraso > tol ? atraso : 0; }
  else if (atraso + saiuAntes + extra > tol) { r.atraso = atraso; r.saiuAntes = saiuAntes; r.extra = extra; }
  r.desc = (r.atraso || 0) + (r.saiuAntes || 0);
  r.status = r.andamento ? 'Trabalhando' : r.incompleto ? 'Incompleto' : 'OK';
  return r;
}

/** Calcula o mês inteiro de um funcionário. regs = { 'AAAA-MM-DD': doc } */
export function calcMes(u, mes, regs, g, now = Date.now()) {
  const [y, m] = mes.split('-').map(Number);
  const ult = new Date(y, m, 0).getDate();
  const hoje = dstr(new Date(now));
  const dias = [];
  for (let d = 1; d <= ult; d++) {
    const dia = mes + '-' + pad(d);
    if (dia > hoje && !regs[dia]) { dias.push({ dia, futuro: true, folga: escala(u, dia).folga, feriado: feriadoDe(g, dia), M: {}, status: '' }); continue; }
    dias.push(calcDia(u, dia, regs[dia], g, now));
  }
  const sal = Number(u.salario) || 0;
  const vh = sal / divisorHoras(g);
  const t = { trabalhados: 0, faltas: 0, atraso: 0, saiuAntes: 0, extra: 0, extra100: 0, desc: 0, trab: 0, incompletos: 0, abonos: 0 };
  for (const r of dias) {
    if (r.futuro || r.antes) continue;
    if (r.falta) t.faltas++;
    if (r.abono) t.abonos++;
    if (r.incompleto && !r.andamento) t.incompletos++;
    if (r.trab > 0) t.trabalhados++;
    t.atraso += r.atraso || 0; t.saiuAntes += r.saiuAntes || 0; t.extra += r.extra || 0; t.extra100 += r.extra100 || 0; t.desc += r.desc || 0; t.trab += r.trab || 0;
  }
  t.valorHora = vh;
  t.salario = sal;
  t.vExtra50 = t.extra / 60 * vh * (1 + (Number(g.pct ?? 50)) / 100);
  t.vExtra100 = t.extra100 / 60 * vh * (1 + (Number(g.pctFeriado ?? 100)) / 100);
  t.vExtra = t.vExtra50 + t.vExtra100;
  t.vAtraso = t.atraso / 60 * vh;
  t.vSaiuAntes = t.saiuAntes / 60 * vh;
  t.vDesc = t.vAtraso + t.vSaiuAntes;
  t.vFaltas = t.faltas * sal / 30;
  t.lanc = lancDoMes(u, mes);
  t.vLancProv = t.lanc.filter(x => LANC_TIPOS[x.k][1] > 0).reduce((a, x) => a + Number(x.v), 0);
  t.vLancDesc = t.lanc.filter(x => LANC_TIPOS[x.k][1] < 0).reduce((a, x) => a + Number(x.v), 0);
  t.enc = encargos(u, t, mes, g);
  t.vInss = t.enc?.inss || 0; t.vIrrf = t.enc?.irrf || 0; t.vFgts = t.enc?.fgts || 0;
  t.saldo = t.vExtra - t.vDesc - t.vFaltas + t.vLancProv - t.vLancDesc - t.vInss - t.vIrrf;
  return { dias, t };
}

/* ---------- INSS, IRRF e FGTS (tabelas oficiais) ----------
 * INSS 2026 (Portaria Interministerial MPS/MF nº 13/2026): progressivo, teto R$ 8.475,55.
 * IRRF 2026 (Lei 15.191/2025 + redução da Lei 15.270/2025). Dependente R$ 189,59; desconto simplificado R$ 607,20.
 * Para um ano sem tabela cadastrada usa a mais recente (avisa no holerite). */
export const TABELAS = {
  2026: {
    inss: [[1621.00, 0.075], [2902.84, 0.09], [4354.27, 0.12], [8475.55, 0.14]],
    irrf: [[2428.80, 0, 0], [2826.65, 0.075, 182.16], [3751.05, 0.15, 394.16], [4664.68, 0.225, 675.49], [Infinity, 0.275, 908.73]],
    dep: 189.59, simplificado: 607.20,
    reducao: r => r <= 5000 ? Infinity : r <= 7350 ? 978.62 - 0.133145 * r : 0
  }
};
export function tabelaDoAno(ano) { const anos = Object.keys(TABELAS).map(Number).sort((a, b) => a - b); const a = anos.filter(x => x <= ano).pop() || anos[0]; return { ano: a, exato: a === ano, ...TABELAS[a] }; }
const c2 = v => Math.round((v + 1e-9) * 100) / 100;
export function calcINSS(base, tb) { let ant = 0, v = 0; for (const [lim, al] of tb.inss) { if (base <= ant) break; v += (Math.min(base, lim) - ant) * al; ant = lim; } return c2(v); }
export function calcIRRF(rend, inss, deps, tb) {
  const legais = inss + (deps || 0) * tb.dep, ded = Math.max(legais, tb.simplificado);
  const base = Math.max(0, rend - ded);
  const [, al, pd] = tb.irrf.find(([lim]) => base <= lim);
  const bruto = Math.max(0, c2(base * al - pd));
  return { base: c2(base), simplificado: ded > legais, bruto, valor: Math.max(0, c2(bruto - Math.max(0, tb.reducao(rend)))) };
}
/** encargos do mês sobre o que foi calculado (t) */
export function encargos(u, t, mes, g) {
  const sal = Number(u.salario) || 0;
  if (!sal || g?.encargos === false) return null;
  const tb = tabelaDoAno(Number(String(mes).slice(0, 4)));
  const premios = t.lanc.filter(x => x.k === 'premio').reduce((a, x) => a + Number(x.v), 0);
  const bruto = Math.max(0, sal + t.vExtra + t.vLancProv - t.vFaltas - t.vDesc);
  const baseInss = Math.max(0, bruto - premios); // prêmio não integra o salário de contribuição (CLT art. 457 §2º)
  const inss = calcINSS(baseInss, tb);
  const ir = calcIRRF(bruto, inss, Number(u.dependentes) || 0, tb);
  return { tb, bruto: c2(bruto), baseInss: c2(baseInss), inss, aliqInss: baseInss ? inss / baseInss : 0, baseIr: ir.base, irSimpl: ir.simplificado, irBruto: ir.bruto, irrf: ir.valor, fgts: c2(baseInss * 0.08) };
}

/** Distância em metros entre dois pontos */
export function distancia(a, b) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 5º dia útil do mês seguinte (sábado conta como dia útil; domingo e feriado não) */
export function quintoDiaUtil(mes, g) {
  const [y, m] = mes.split('-').map(Number);
  const fer = new Set([...FERIADOS_NACIONAIS, ...listaFeriados(g)].map(f => f.d));
  let d = new Date(y, m, 1), n = 0;
  while (true) { if (d.getDay() !== 0 && !fer.has(dstr(d))) { n++; if (n === 5) return d; } d.setDate(d.getDate() + 1); }
}
