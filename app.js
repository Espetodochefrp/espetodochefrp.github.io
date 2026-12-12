import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, connectAuthEmulator, initializeAuth, inMemoryPersistence, onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword, updatePassword, sendPasswordResetEmail, EmailAuthProvider, reauthenticateWithCredential } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs, onSnapshot, serverTimestamp, writeBatch, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, DOMINIO, ENDERECO, EMPRESA } from "./config.js?v=1797113147";
import { TIPOS, NOMES, CURTO, pad, dstr, pD, addD, hm, hmin, brl, tmin, GERAL_PADRAO, cargaMin, divisorHoras, LANC_TIPOS, lancChave, lancDoMes, listaFeriados, feriadoDe, quintoDiaUtil, calcDia, calcMes, distancia } from "./calc.js?v=1797113147";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const dBr = s => { const d = pD(s); return DSEM[d.getDay()] + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
const mesAtual = () => dstr(new Date()).slice(0, 7);
const nomeMes = m => { const [y, mm] = m.split('-').map(Number); return new Date(y, mm - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
const emailDe = u => { u = u.trim().toLowerCase(); return u.includes('@') ? u : u.replace(/\s+/g, '.') + '@' + DOMINIO; };
const chaveUser = u => u.trim().toLowerCase().replace(/\s+/g, '.').replace(/[\/]/g, '');
// depois de uma "nova senha" pelo RH, o usuário passa a apontar para outro login interno
async function emailLogin(u) {
  if (u.includes('@')) return emailDe(u);
  try { const s = await getDoc(doc(db, 'logins', chaveUser(u))); if (s.exists() && s.data().email) return s.data().email; } catch (e) { }
  return emailDe(u);
}
function aviso(t) { const a = $('#aviso'); a.textContent = t || ''; a.classList.toggle('hide', !t); }
function erroFb(e) {
  const c = e && e.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Usuário ou senha incorretos. Confira e tente de novo. Se você ainda não tem cadastro, fale com o RH da Espetaria.';
  if (c.includes('email-already-in-use')) return 'Esse usuário já existe.';
  if (c.includes('weak-password')) return 'A senha precisa de pelo menos 6 caracteres.';
  if (c.includes('permission-denied')) return 'Ação não permitida.';
  if (c.includes('network') || c.includes('unavailable')) return 'Sem internet. Tente de novo.';
  if (c.includes('too-many-requests')) return 'Muitas tentativas. Aguarde alguns minutos.';
  return 'Algo deu errado. Tente de novo.';
}

// identificador fixo deste celular
function deviceId() {
  try {
    let id = localStorage.getItem('pontoDevice');
    if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)); localStorage.setItem('pontoDevice', id); }
    return id;
  } catch (e) { return null; }
}
const DEVICE = deviceId();

// ---------- qual link: funcionário (/) ou RH (/rh) ----------
const MODO_RH = /\/rh\/?/.test(location.pathname);
if (MODO_RH) {
  $('#lTit').textContent = 'Painel do RH';
  $('#lTxt').textContent = 'Acesso restrito ao RH da Espetaria.';
  $('#lUser').placeholder = 'usuário do RH';
  $('.login .esq:last-of-type').textContent = 'Funcionário? Use o link espetodochefrp.github.io';
  $('.login .esq').firstChild.textContent = 'Esqueceu a senha? ';
  $('#bEsqueci').textContent = 'Recuperar pelo e-mail'; $('#bEsqueci').classList.remove('hide');
  $('.login .esq').insertAdjacentHTML('afterend', '<p class="mut esq">Esqueceu a senha e seu usuário não é um e-mail? Peça a outra pessoa do RH para gerar uma <b>Nova senha</b> na aba Equipe, ou toque em <b>"Sou do RH e ainda não tenho cadastro"</b> e cadastre-se de novo com o código do RH, usando outro usuário.</p>');
}

// ---------- instalar no celular ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { });
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ua = navigator.userAgent;
const ehIphone = /iPhone|iPad|iPod/.test(ua);
const ehAppInterno = /FBAN|FBAV|Instagram|WhatsApp|; wv\)/.test(ua);
let pedidoInstalar = null;
function mostraInstalar(html, botao) {
  try { if (sessionStorage.getItem('instX')) return; } catch (e) { }
  if (instalado()) return;
  $('#instTx').innerHTML = html;
  $('#instBtn').classList.toggle('hide', !botao);
  $('#inst').classList.remove('hide');
}
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); pedidoInstalar = e;
  mostraInstalar(MODO_RH ? '<b>Instale o painel do RH</b>Fica com um ícone próprio na tela inicial.' : '<b>Instale o app no celular</b>Fica com o ícone da Espetaria na tela inicial.', true);
});
$('#instBtn').addEventListener('click', async () => {
  if (!pedidoInstalar) return;
  pedidoInstalar.prompt();
  try { await pedidoInstalar.userChoice; } catch (e) { }
  pedidoInstalar = null; $('#inst').classList.add('hide');
});
$('#instX').addEventListener('click', () => { $('#inst').classList.add('hide'); try { sessionStorage.setItem('instX', '1'); } catch (e) { } });
addEventListener('appinstalled', () => $('#inst').classList.add('hide'));
setTimeout(() => {
  if (instalado() || pedidoInstalar) return;
  if (ehIphone) mostraInstalar('<b>Instale o app no iPhone</b>Toque em <span class="passo">⬆</span> Compartilhar e depois em <b style="display:inline">Adicionar à Tela de Início</b>.', false);
  else if (ehAppInterno) mostraInstalar('<b>Abra no Chrome para instalar</b>Toque nos <span class="passo">⋮</span> e escolha <b style="display:inline">Abrir no Chrome</b>.', false);
  else mostraInstalar('<b>Instale o app no celular</b>Toque nos <span class="passo">⋮</span> do navegador e depois em <b style="display:inline">Instalar app</b> ou <b style="display:inline">Adicionar à tela inicial</b>.', false);
}, 2500);

if (firebaseConfig.apiKey === 'COLE_AQUI') {
  document.body.insertAdjacentHTML('beforeend', '<div class="view"><div class="card narrow"><h2>Falta configurar</h2><p class="mut">Abra o arquivo <b>config.js</b> e cole os dados do seu projeto Firebase (veja o LEIA-ME).</p></div></div>');
  throw new Error('config.js não preenchido');
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
// só para testes locais (http://localhost/?emu)
const EMU = location.hostname === 'localhost' && location.search.includes('emu');
if (EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }

let criando = false;
let perfil = null, geral = { ...GERAL_PADRAO }, temGeral = false;
let subs = [];
const unsubAll = () => { subs.forEach(f => f()); subs = []; };

// ---------- relógio ----------
function tick() {
  const d = new Date();
  const h = $('#hora'); if (h) h.innerHTML = pad(d.getHours()) + ':' + pad(d.getMinutes()) + '<span class="sec">' + pad(d.getSeconds()) + '</span>';
  const p = $('#data'); if (p) p.textContent = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}
tick(); setInterval(tick, 1000);

function mostra(id) { for (const v of ['vLogin', 'vSetup', 'vPedeSenha', 'vPedido', 'vAguarda', 'vNova', 'vFunc', 'vRH']) $('#' + v).classList.toggle('hide', v !== id); }
// Menu lateral (gaveta) no lugar da barra de abas
const ICONES = { tabsR: { hoje: '🕒', mes: '📊', plan: '📁', docs: '🗂️', equipe: '👥', config: '⚙️' }, tabsF: { bater: '⏰', meu: '📋', docs: '📄', conta: '🔑' } };
function menuLateral(nav, titulo) {
  const ico = ICONES[nav.id] || {};
  const bar = document.createElement('button'); bar.type = 'button'; bar.className = 'menubar';
  bar.innerHTML = '<span class="hamb" aria-hidden="true"><i></i><i></i><i></i></span><span class="mbico"></span><b></b><small>Menu</small>';
  nav.before(bar);
  const atual = () => { const on = nav.querySelector('button.on') || nav.querySelector('button'); if (!on) return; bar.querySelector('.mbico').textContent = ico[on.dataset.t] || ''; bar.querySelector('b').textContent = on.textContent; };
  atual(); new MutationObserver(atual).observe(nav, { subtree: true, attributes: true, childList: true, characterData: true });
  bar.addEventListener('click', () => {
    let dr = $('#drawer'); if (!dr) { dr = document.createElement('div'); dr.id = 'drawer'; dr.className = 'drawer'; document.body.appendChild(dr); }
    const logo = $('.top img')?.src || '';
    dr.innerHTML = `<div class="dpanel" role="dialog" aria-label="Menu"><div class="dhead"><img src="${esc(logo)}" alt=""><div><b>Espetaria do Chef</b><small>${esc(titulo)}</small></div></div>
      <p class="dsec">Menu</p>${[...nav.querySelectorAll('button')].map(b => `<button type="button" class="ditem ${b.classList.contains('on') ? 'on' : ''}" data-ir="${esc(b.dataset.t)}"><span class="dico">${ico[b.dataset.t] || '•'}</span><span>${esc(b.textContent)}</span></button>`).join('')}
      <button type="button" class="ditem sair" data-ir="__sair"><span class="dico">🚪</span><span>Sair</span></button></div>`;
    dr.classList.add('aberto'); document.body.classList.add('semscroll');
    const fecha = () => { dr.classList.remove('aberto'); document.body.classList.remove('semscroll'); };
    dr.onclick = e => {
      const it = e.target.closest('[data-ir]');
      if (it) { fecha(); if (it.dataset.ir === '__sair') $('#bSair').click(); else { nav.querySelector(`[data-t="${it.dataset.ir}"]`).click(); scrollTo({ top: 0 }); } return; }
      if (!e.target.closest('.dpanel')) fecha();
    };
  });
}
function tabs(nav, map, cb) {
  nav.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    nav.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    for (const [k, sel] of Object.entries(map)) $(sel).classList.toggle('hide', k !== b.dataset.t);
    cb(b.dataset.t);
  });
}

// ---------- login ----------
async function telaLogin() {
  mostra('vLogin'); $('#bPedeSenha').classList.toggle('hide', MODO_RH); $('#bSair').classList.add('hide'); $('#quem').textContent = MODO_RH ? 'Painel do RH' : 'Espetaria do Chef';
  if (!MODO_RH) return;
  try { const s = await getDoc(doc(db, 'config', 'setup')); $('#bSetup').classList.toggle('hide', s.exists()); $('#bPedido').classList.toggle('hide', !s.exists()); } catch (e) { }
}
$('#fLogin').addEventListener('submit', async e => {
  e.preventDefault(); const m = $('#lMsg'); m.textContent = '';
  const b = e.target.querySelector('button'); b.disabled = true;
  try { await signInWithEmailAndPassword(auth, await emailLogin($('#lUser').value), $('#lSenha').value); try { localStorage.setItem('pontoUser', $('#lUser').value.trim()); } catch (e) { } }
  catch (err) { m.className = 'msg err aviso-fixo'; m.textContent = erroFb(err); }
  b.disabled = false;
});
$('#bEsqueci').addEventListener('click', async () => {
  const u = $('#lUser').value.trim(); const m = $('#lMsg');
  if (!u.includes('@')) { m.textContent = 'Digite seu e-mail no campo Usuário e toque aqui de novo. Sem e-mail? Peça ao RH uma senha nova.'; return; }
  try { await sendPasswordResetEmail(auth, u); m.className = 'msg okt'; m.textContent = 'Enviamos um e-mail para trocar a senha.'; }
  catch (err) { m.className = 'msg err'; m.textContent = erroFb(err); }
});
$('#bSetup').addEventListener('click', () => mostra('vSetup'));
$('#bPedido').addEventListener('click', () => mostra('vPedido'));
$('#bPedeSenha').addEventListener('click', () => { $('#psUser').value = $('#lUser').value; mostra('vPedeSenha'); });
$('#bPsVolta').addEventListener('click', telaLogin);
$('#fPedeSenha').addEventListener('submit', async e => {
  e.preventDefault(); const m = $('#psMsg'); const b = e.target.querySelector('.btn'); b.disabled = true;
  try {
    await setDoc(doc(collection(db, 'senhaPedidos')), { nome: $('#psNome').value.trim().slice(0, 80), usuario: $('#psUser').value.trim().toLowerCase().slice(0, 60), status: 'pendente', criado: Date.now() });
    e.target.innerHTML = '<p class="msg okt" style="font-size:17px">Pedido enviado! O RH vai gerar uma senha provisória e te passar. Com ela, entre normalmente e crie sua senha nova.</p>';
  } catch (err) { b.disabled = false; m.textContent = erroFb(err); }
});
$('#bPedVoltar').addEventListener('click', telaLogin);
$('#bAgVer').addEventListener('click', () => location.reload());
$('#fPedido').addEventListener('submit', async e => {
  e.preventDefault(); const m = $('#pMsg'); m.textContent = '';
  if ($('#pS1').value.length < 6) { m.textContent = 'A senha precisa ter pelo menos 6 letras ou números.'; return; }
  if ($('#pS1').value !== $('#pS2').value) { m.textContent = 'As duas senhas não estão iguais.'; return; }
  const b = e.target.querySelector('button.btn'); b.disabled = true; criando = true;
  try {
    const usuario = $('#pUser').value.trim();
    let cred;
    try { cred = await createUserWithEmailAndPassword(auth, emailDe(usuario), $('#pS1').value); }
    catch (err) {
      // usuário que ficou pela metade numa tentativa anterior: entra com a mesma senha e completa
      if (!String(err.code).includes('email-already-in-use')) throw err;
      try { cred = await signInWithEmailAndPassword(auth, emailDe(usuario), $('#pS1').value); }
      catch (e2) { throw { code: 'usuario-existe' }; }
      const ja = await getDoc(doc(db, 'users', cred.user.uid)).catch(() => null);
      if (ja && ja.exists()) { location.reload(); return; }
    }
    try {
      await setDoc(doc(db, 'users', cred.user.uid), { nome: $('#pNome').value.trim(), usuario, papel: 'rh', ativo: true, device: null, codigo: $('#pCod').value.trim(), criadoEm: serverTimestamp() });
    } catch (err) {
      try { await cred.user.delete(); } catch (e) { } await signOut(auth).catch(() => { });
      throw err;
    }
    location.reload();
  } catch (err) { criando = false; b.disabled = false; m.textContent = err.code === 'permission-denied' ? 'Código do RH incorreto. Confira com o responsável pelo RH.' : err.code === 'usuario-existe' ? 'Esse usuário já existe com outra senha. Escolha outro nome de usuário.' : erroFb(err) + ' (' + (err.code || err.message || 'erro') + ')'; }
});
['#lUser', '#lSenha'].forEach(q => $(q).addEventListener('input', () => { const m = $('#lMsg'); if (m.classList.contains('aviso-fixo')) { m.textContent = ''; m.className = 'msg err'; } }));
$('#lVer').addEventListener('change', e => { $('#lSenha').type = e.target.checked ? 'text' : 'password'; });
try { const u = localStorage.getItem('pontoUser'); if (u) $('#lUser').value = u; } catch (e) { }
$('#bVoltar').addEventListener('click', telaLogin);
$('#fSetup').addEventListener('submit', async e => {
  e.preventDefault(); const m = $('#sMsg'); m.textContent = '';
  const b = e.target.querySelector('button'); b.disabled = true; criando = true;
  try {
    const usuario = $('#sUser').value.trim();
    const cred = await createUserWithEmailAndPassword(auth, emailDe(usuario), $('#sSenha').value);
    const uid = cred.user.uid;
    const batch = writeBatch(db);
    batch.set(doc(db, 'config', 'setup'), { rh: uid, criadoEm: serverTimestamp() });
    batch.set(doc(db, 'users', uid), { nome: $('#sNome').value.trim(), usuario, papel: 'rh', ativo: true, device: null, salario: 0, entrada: '17:00', saida: '23:30', intervalo: 60, folgas: [], inicio: dstr(new Date()) });
    await batch.commit();
    location.reload();
  } catch (err) { m.textContent = err.code === 'permission-denied' ? 'O app já foi configurado. Entre com a conta do RH.' : erroFb(err); b.disabled = false; criando = false; }
});
$('#bSair').addEventListener('click', () => { if (confirm('Sair do app? Para entrar de novo vai precisar da senha.')) signOut(auth); });

let msgSaida = '';
async function sairCom(msg) { msgSaida = msg; await signOut(auth); }
onAuthStateChanged(auth, async user => {
  if (criando) return;
  unsubAll(); perfil = null; aviso('');
  if (!user) {
    await telaLogin();
    if (msgSaida) { const m = $('#lMsg'); m.className = 'msg err aviso-fixo'; m.textContent = msgSaida; msgSaida = ''; }
    return;
  }
  try {
    const s = await getDoc(doc(db, 'users', user.uid));
    if (!s.exists() || s.data().apagado) { await sairCom('Não encontramos seu cadastro. Fale com o RH da Espetaria para liberar seu acesso.'); return; }
    perfil = { id: user.uid, ...s.data() };
    try { const g = await getDoc(doc(db, 'config', 'geral')); if (g.exists()) { geral = { ...GERAL_PADRAO, ...g.data() }; temGeral = true; } } catch (e) { }
    $('#quem').textContent = perfil.nome + (perfil.papel === 'rh' ? ' · RH' : '');
    $('#bSair').classList.remove('hide');
    if (perfil.papel === 'pendente') { mostra('vAguarda'); return; }
    if (perfil.papel === 'recusado') { await sairCom('Seu pedido de acesso ao RH não foi aprovado.'); return; }
    if (perfil.ativo === false) { await sairCom('Seu acesso está desativado. Fale com o RH da Espetaria.'); return; }
    if (perfil.papel === 'rh' && !MODO_RH) { location.replace('/rh/'); return; }
    if (perfil.papel !== 'rh' && MODO_RH) { await sairCom('Este link é só do RH. Para bater o ponto, use o link dos funcionários: espetodochefrp.github.io'); return; }
    if (perfil.papel === 'rh' && perfil.trocarSenha) { $('#vNova .esq').classList.add('hide'); mostra('vNova'); $('#nNome').textContent = perfil.nome.split(' ')[0]; return; }
    if (perfil.papel === 'rh') iniciaRH(); else iniciaFunc();
  } catch (err) { aviso(erroFb(err)); }
});

// ================= FUNCIONÁRIO =================
let aberto = null, local = null, watchId = null, meusPedidos = [];
menuLateral($('#tabsF'), 'Cartão de ponto');
tabs($('#tabsF'), { bater: '#fBater', meu: '#fMeu', docs: '#fDocs', conta: '#fConta' }, t => { if (t === 'meu') meuCartao(); if (t === 'docs') meusDocs(); if (t === 'conta') minhaConta(); });

async function iniciaFunc() {
  // primeiro acesso: troca a senha provisória antes de tudo
  if (perfil.trocarSenha && !perfil.device) { mostra('vNova'); $('#nNome').textContent = perfil.nome.split(' ')[0]; return; }
  mostra('vFunc');
  // vincula o celular
  if (!perfil.device && DEVICE) {
    try { await updateDoc(doc(db, 'users', perfil.id), { device: DEVICE }); perfil.device = DEVICE; } catch (e) { }
  }
  subs.push(onSnapshot(doc(db, 'users', perfil.id), s => { if (s.exists()) { perfil = { id: s.id, ...s.data() }; renderPunch(); } }));
  subs.push(onSnapshot(doc(db, 'config', 'geral'), s => { if (s.exists()) { geral = { ...GERAL_PADRAO, ...s.data() }; temGeral = true; renderPunch(); } }));
  iniciaGps();
  meusDocs();
  await carregaAberto();
}

function iniciaGps() {
  if (!navigator.geolocation) { local = { erro: 'Este celular não tem localização.' }; return; }
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition(
    p => { local = { lat: p.coords.latitude, lng: p.coords.longitude, prec: Math.round(p.coords.accuracy), em: Date.now() }; renderPunch(); },
    e => { local = { erro: e.code === 1 ? 'Permita o acesso à localização para bater o ponto.' : 'Não foi possível achar sua localização. Vá para perto da porta ou ligue o GPS.' }; renderPunch(); },
    { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
  );
}

async function carregaAberto() {
  const hoje = dstr(new Date()), ontem = dstr(addD(new Date(), -1));
  try {
    const [h, o] = await Promise.all([getDoc(doc(db, 'dias', perfil.id + '_' + hoje)), getDoc(doc(db, 'dias', perfil.id + '_' + ontem))]);
    const od = o.exists() ? o.data() : null;
    const eOntem = od?.marcas?.entrada?.ts?.toDate?.();
    if (od && eOntem && !od.marcas.saida && Date.now() - eOntem.getTime() < 16 * 3600e3) aberto = { id: o.id, dia: ontem, d: od, existe: true };
    else aberto = { id: h.id, dia: hoje, d: h.exists() ? h.data() : null, existe: h.exists() };
  } catch (e) { aberto = null; aviso(erroFb(e)); }
  renderPunch();
}

function proximas(marcas) {
  const tem = t => !!marcas?.[t];
  if (tem('saida')) return [];
  if (!tem('entrada')) return ['entrada'];
  if (!tem('saida_janta')) return ['saida_janta', 'saida'];
  if (!tem('volta_janta')) return ['volta_janta'];
  return ['saida'];
}

function renderPunch() {
  const box = $('#punch'); if (!box || !perfil || perfil.papel === 'rh') return;
  if (!aberto) { box.innerHTML = '<p class="mut">Carregando…</p>'; return; }
  const marcas = aberto.d?.marcas || {};
  const ops = proximas(marcas);
  let dist = null, dentro = false, locTxt = 'Buscando sua localização…', locCls = '';
  if (!temGeral || geral.lat == null) { locTxt = 'O RH ainda não cadastrou o local da espetaria.'; locCls = 'bad'; }
  else if (local?.erro) { locTxt = local.erro; locCls = 'bad'; }
  else if (local) {
    dist = distancia(local, geral); dentro = dist <= geral.raio;
    locTxt = dentro ? `Você está na espetaria (${Math.round(dist)} m)` : `Fora da espetaria: ${dist >= 1000 ? (dist / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(dist) + ' m'} de distância`;
    locCls = dentro ? 'ok' : 'bad';
  }
  const celularOk = perfil.device && perfil.device === DEVICE;
  let bloqueio = '';
  if (!DEVICE) bloqueio = 'Este navegador não permite identificar o celular. Use o Chrome ou o Safari normal (sem aba anônima).';
  else if (!perfil.device) bloqueio = 'Vinculando este celular…';
  else if (!celularOk) bloqueio = 'Este não é o celular cadastrado para você. Peça ao RH para liberar um celular novo.';
  const titulo = aberto.dia !== dstr(new Date()) ? `Turno de ${dBr(aberto.dia)}` : 'Hoje';
  box.innerHTML = `<h3>${esc(perfil.nome.split(' ')[0])}, ${titulo.toLowerCase()}</h3>
    <p class="mut" style="margin:4px 0 0">Seu horário: ${esc(perfil.entrada)} às ${esc(perfil.saida)} · janta ${esc(perfil.intervalo)} min</p>
    <div class="loc"><i class="dot ${locCls}"></i><span>${esc(locTxt)}</span></div>
    ${bloqueio ? `<p class="msg err">${esc(bloqueio)}</p>` : ''}
    <div class="passos">${TIPOS.map((t, i) => {
      const d = marcas[t]?.ts?.toDate?.(); const pode = ops.includes(t);
      const prox = pode && t === ops[0];
      if (d) return `<div class="passo4 feito"><span class="n">✓</span><span class="nm">${NOMES[t]}</span><b class="num">${hm(d)}</b></div>`;
      if (pode) return `<button class="passo4 ${prox ? 'prox' : 'alt'}" data-a="${t}" ${!dentro || bloqueio ? 'disabled' : ''}><span class="n">${i + 1}</span><span class="nm">${NOMES[t]}</span><b>Bater</b></button>`;
      return `<div class="passo4 espera"><span class="n">${i + 1}</span><span class="nm">${NOMES[t]}</span><b class="num">--:--</b></div>`;
    }).join('')}</div>
    ${!ops.length ? '<p class="msg okt">Jornada encerrada. Bom descanso!</p>' : ops.includes('saida') && ops.includes('saida_janta') ? '<p class="note">Sem janta hoje? Pode tocar direto em Saída.</p>' : ''}
    <div class="msg" id="pMsg"></div>`;
}

function abreEsqueci() {
  const hoje = new Date();
  $('#sheet').innerHTML = `<h3>Esqueci de bater o ponto</h3>
  <p class="mut">Informe o horário certo. O RH vai conferir e aprovar.</p>
  <form id="fEsq"><label for="eqD">Dia do turno (o dia em que você entrou)</label><select id="eqD">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = dstr(addD(hoje, -i)); return `<option value="${d}">${i === 0 ? 'Hoje' : i === 1 ? 'Ontem' : ''} ${dBr(d)}</option>`; }).join('')}</select>
  <label for="eqT">Qual ponto você esqueceu?</label><select id="eqT">${TIPOS.map(t => `<option value="${t}">${NOMES[t]}</option>`).join('')}</select>
  <label for="eqH">Horário certo</label><input id="eqH" type="time" required>
  <label for="eqM">Motivo (opcional)</label><input id="eqM" maxlength="200" placeholder="ex.: celular descarregou">
  <div class="msg err" id="eqMsg"></div>
  <div class="fact"><button class="btn">Enviar para o RH</button><button type="button" class="btn g" id="ajX">Cancelar</button></div></form>`;
  $('#modal').classList.remove('hide');
}
$('#sheet').addEventListener('submit', async e => {
  if (e.target.id !== 'fEsq') return; e.preventDefault();
  const b = e.target.querySelector('.btn'); b.disabled = true;
  try {
    await setDoc(doc(collection(db, 'pedidos')), { uid: perfil.id, nome: perfil.nome, dia: $('#eqD').value, tipo: $('#eqT').value, hora: $('#eqH').value, motivo: $('#eqM').value.trim().slice(0, 200), status: 'pendente', criado: Date.now() });
    fechaModal(); const m = $('#pMsg'); if (m) { m.className = 'msg okt'; m.textContent = 'Pedido enviado. Aguarde o RH aprovar.'; }
  } catch (err) { b.disabled = false; $('#eqMsg').textContent = erroFb(err); }
});
// Antes de bater: confirma qual ponto é, e avisa quando parece engano
const ICONE = { entrada: '🟢', saida_janta: '🍽️', volta_janta: '↩️', saida: '🏠' };
function avisosPonto(tipo) {
  const mk = aberto?.d?.marcas || {}, ag = Date.now();
  const t = k => mk[k]?.ts?.toDate?.()?.getTime?.();
  const min = ms => Math.round(ms / 60000);
  const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
  const av = [];
  const ent = t('entrada');
  if (tipo === 'entrada') {
    const prev = tmin(perfil.entrada), agoraMin = new Date().getHours() * 60 + new Date().getMinutes();
    let dif = prev - agoraMin; if (dif < -720) dif += 1440; if (dif > 720) dif -= 1440;
    if (dif > 60) av.push(`Seu horário de entrada é ${perfil.entrada}. Ainda faltam ${dur(dif)}.`);
  }
  if (tipo === 'saida_janta' && ent && ag - ent < 60 * 60000) av.push(`Você entrou há só ${dur(min(ag - ent))}. É mesmo a hora da janta?`);
  if (tipo === 'volta_janta' && t('saida_janta') && ag - t('saida_janta') < 15 * 60000) av.push(`Você saiu para a janta há só ${dur(min(ag - t('saida_janta')))}. Já está voltando?`);
  if (tipo === 'saida') {
    if (!mk.saida_janta) av.push('Você ainda não marcou a janta. Se for só sair para jantar, cancele e toque em <b>Saída p/ janta</b>. A <b>Saída</b> encerra o seu dia.');
    if (mk.saida_janta && !mk.volta_janta) av.push('Você está no intervalo da janta. Se está voltando, cancele e toque em <b>Volta da janta</b>.');
    if (ent) {
      let jor = tmin(perfil.saida) - tmin(perfil.entrada); if (jor <= 0) jor += 1440;
      const prevS = new Date(ent); const [eh, em] = String(perfil.entrada).split(':').map(Number);
      const base = new Date(ent); base.setHours(eh, em, 0, 0); if (base.getTime() - ent > 720 * 60000) base.setDate(base.getDate() - 1);
      const fim = base.getTime() + jor * 60000; const falta = min(fim - ag);
      if (falta > 30) av.push(`Seu horário de saída é ${perfil.saida}. Ainda faltam ${dur(falta)} para o fim do turno.`);
    }
  }
  return av;
}
function confirmaPonto(tipo) {
  const av = avisosPonto(tipo), agora = new Date();
  $('#sheet').innerHTML = `<div class="confp ${av.length ? 'alerta' : ''}">
    ${av.length ? '<p class="confp-tit">⚠️ Atenção, confira antes</p>' : '<p class="confp-tit">Confirme o seu ponto</p>'}
    <div class="confp-tipo"><span>${ICONE[tipo]}</span><b>${NOMES[tipo]}</b><small>agora, ${hm(agora)}</small></div>
    ${av.map(a => `<p class="confp-av">${a}</p>`).join('')}
    <div class="fact" style="flex-direction:column;gap:10px"><button class="btn big" id="confSim" data-tipo="${tipo}">Sim, bater ${NOMES[tipo]}</button><button type="button" class="btn g big" id="ajX">Cancelar</button></div></div>`;
  $('#modal').classList.remove('hide');
}
$('#sheet').addEventListener('click', e => {
  if (e.target.closest('#confSim')) { const tipo = e.target.closest('#confSim').dataset.tipo; fechaModal(); const b = document.querySelector(`#punch [data-a="${tipo}"]`); if (b && !b.disabled) baterPonto(tipo, b); }
});
$('#punch').addEventListener('click', e => {
  if (e.target.id === 'bEsqueci2') return abreEsqueci();
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  confirmaPonto(b.dataset.a);
});
async function baterPonto(tipo, b) {
  const m = $('#pMsg');
  if (!local || local.erro || Date.now() - local.em > 60000) { m.className = 'msg err'; m.textContent = 'Atualizando sua localização, tente em alguns segundos.'; iniciaGps(); return; }
  if (distancia(local, geral) > geral.raio) { m.className = 'msg err'; m.textContent = 'Você precisa estar na espetaria para bater o ponto.'; return; }
  b.disabled = true; b.textContent = 'Registrando…';
  const marca = { ts: serverTimestamp(), lat: local.lat, lng: local.lng, prec: local.prec, ajuste: false, device: DEVICE };
  try {
    const ref = doc(db, 'dias', aberto.id);
    if (!aberto.existe) {
      if (tipo !== 'entrada') throw { code: 'seq' };
      await setDoc(ref, { uid: perfil.id, dia: aberto.dia, mes: aberto.dia.slice(0, 7), marcas: { entrada: marca }, ultima: 'entrada' });
    } else {
      await updateDoc(ref, { ['marcas.' + tipo]: marca, ultima: tipo });
    }
    await carregaAberto();
    const d = aberto?.d?.marcas?.[tipo]?.ts?.toDate?.();
    const m2 = $('#pMsg'); m2.className = 'msg okt'; m2.textContent = `${NOMES[tipo]} registrada às ${d ? hm(d) : 'agora'}.`;
    if (navigator.vibrate) navigator.vibrate(120);
  } catch (err) {
    b.disabled = false; b.textContent = NOMES[tipo];
    m.className = 'msg err';
    m.textContent = err.code === 'permission-denied' ? 'O ponto foi recusado: confira se está na espetaria e no seu celular cadastrado.' : erroFb(err);
    carregaAberto();
  }
}

let mesF = mesAtual();
async function meuCartao() {
  const box = $('#fMeu');
  box.innerHTML = `<div class="bar"><div><label for="mF">Mês</label><input type="month" id="mF" value="${mesF}"></div></div><div id="mOut"><p class="mut">Carregando…</p></div>`;
  $('#mF').addEventListener('change', e => { mesF = e.target.value || mesAtual(); meuCartao(); });
  try {
    const q = await getDocs(query(collection(db, 'dias'), where('uid', '==', perfil.id), where('mes', '==', mesF)));
    const regs = {}; q.forEach(d => regs[d.data().dia] = d.data());
    const { dias, t } = calcMes(perfil, mesF, regs, geral);
    $('#mOut').innerHTML = `<div class="kpis">
      <div class="kpi"><div class="big">${t.trabalhados}</div><span>dias trabalhados</span></div>
      <div class="kpi"><div class="big">${t.faltas}</div><span>faltas</span></div>
      <div class="kpi"><div class="big num">${hmin(t.atraso)}</div><span>de atraso</span></div>
      <div class="kpi"><div class="big num">${hmin(t.extra + t.extra100)}</div><span>de hora extra</span></div></div>
      ${tabelaDias(dias, false)}
      <p class="note">Viu algo errado? Fale com o RH para corrigir.</p>`;
  } catch (err) { $('#mOut').innerHTML = `<p class="msg err">${esc(erroFb(err))}</p>`; }
}

function minhaConta() {
  $('#fConta').innerHTML = `<div class="card" style="max-width:460px"><h3>Trocar minha senha</h3>
    <form id="fSenha"><label for="cA">Senha atual</label><input id="cA" type="password" required>
    <label for="cN">Nova senha (mínimo 6)</label><input id="cN" type="password" minlength="6" required>
    <div class="msg" id="cMsg"></div><button class="btn full">Salvar</button></form></div>`;
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'fSenha') return; e.preventDefault();
  const m = $('#cMsg');
  try {
    const u = auth.currentUser;
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, $('#cA').value));
    await updatePassword(u, $('#cN').value);
    m.className = 'msg okt'; m.textContent = 'Senha trocada.'; e.target.reset();
  } catch (err) { m.className = 'msg err'; m.textContent = erroFb(err); }
});

// tabela de dias (usada pelo funcionário e pelo RH)
function tabelaDias(dias, rh) {
  const st = r => r.falta ? '<span class="pill p-bad">Falta</span>' : r.status === 'Abonado' ? `<span class="pill p-int">Abonado</span>` : r.status === 'Incompleto' ? '<span class="pill p-bad">Incompleto</span>' : r.status === 'Trabalhando' ? '<span class="pill p-on">Trabalhando</span>' : r.status ? `<span class="pill p-off">${esc(r.status)}</span>` : '';
  const rows = dias.filter(r => !r.futuro && !r.antes).map(r => `<tr class="${r.falta ? 'falta' : ''} ${rh ? 'click' : ''}" data-dia="${r.dia}">
    <td class="num">${dBr(r.dia)}${r.feriado ? ' <span class="pill p-int" title="' + esc(r.feriado) + '">feriado</span>' : ''}</td>${TIPOS.map(t => `<td class="num">${hm(r.M?.[t])}</td>`).join('')}
    <td class="r num">${r.trab ? hmin(r.trab) : ''}</td><td class="r num">${r.atraso ? hmin(r.atraso) : ''}</td><td class="r num">${r.extra ? hmin(r.extra) : ''}</td><td class="r num">${r.extra100 ? hmin(r.extra100) : ''}</td>${rh ? `<td class="r num">${r.saiuAntes ? hmin(r.saiuAntes) : ''}</td>` : ''}
    <td>${st(r)}${r.ajuste ? ' <span class="pill p-int">ajustado</span>' : ''}${r.abono?.motivo ? ' <span class="mut" style="font-size:13px">' + esc(r.abono.motivo) + '</span>' : ''}</td></tr>`).join('');
  return `<div class="scroll"><table><thead><tr><th>Dia</th><th>Entrada</th><th>Saída janta</th><th>Volta janta</th><th>Saída</th><th class="r">Trabalhado</th><th class="r">Atraso</th><th class="r">Extra 50%</th><th class="r">Extra 100%</th>${rh ? '<th class="r">Saiu antes</th>' : ''}<th>Situação</th></tr></thead><tbody>${rows || `<tr><td colspan="10" class="mut">Nenhum dia neste mês.</td></tr>`}</tbody></table></div>`;
}

// ================= RH =================
let equipe = [], tabR = 'hoje', hojeRegs = [], pedidos = [], senhaPeds = [];
menuLateral($('#tabsR'), 'Painel do RH');
tabs($('#tabsR'), { hoje: '#rHoje', mes: '#rMes', plan: '#rPlan', docs: '#rDocs', equipe: '#rEquipe', config: '#rConfig' }, t => { tabR = t; renderRH(); });

function iniciaRH() {
  mostra('vRH');
  // código inicial do RH, criado na primeira vez que o painel abre
  // documentos antigos (sem 'enviado') que já foram assinados continuam com o funcionário
  getDocs(query(collection(db, 'documentos'), where('assinFunc', '!=', null))).then(q => q.docs.forEach(x => { if (x.data().enviado !== true) updateDoc(x.ref, { enviado: true }).catch(() => { }); })).catch(() => { });
  getDoc(doc(db, 'config', 'codigoRH')).then(s => { if (!s.exists() && !s.metadata.fromCache) setDoc(doc(db, 'config', 'codigoRH'), { codigo: '8124' }); }).catch(() => { });
  subs.push(onSnapshot(collection(db, 'users'), s => { equipe = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tabR !== 'config' && !editando()) renderRH(); }, e => aviso(erroFb(e))));
  subs.push(onSnapshot(doc(db, 'config', 'geral'), s => { if (s.exists()) { geral = { ...GERAL_PADRAO, ...s.data() }; temGeral = true; } }));
  subs.push(onSnapshot(query(collection(db, 'senhaPedidos'), where('status', '==', 'pendente')), s => { senhaPeds = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.criado || 0) - (b.criado || 0)); if (tabR === 'hoje') renderHoje(); }, () => { }));
  subs.push(onSnapshot(query(collection(db, 'pedidos'), where('status', '==', 'pendente')), s => { pedidos = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.criado || 0) - (b.criado || 0)); if (tabR === 'hoje') renderHoje(); }, () => { }));
  const hoje = dstr(new Date()), ontem = dstr(addD(new Date(), -1));
  subs.push(onSnapshot(query(collection(db, 'dias'), where('dia', 'in', [ontem, hoje])), s => { hojeRegs = s.docs.map(d => d.data()); if (tabR === 'hoje') renderHoje(); }));
  if (!temGeral) aviso('Primeiro passo: vá na aba Ajustes e cadastre o local da espetaria (estando lá).');
  renderRH();
}
const editando = () => { const a = document.activeElement; return a && /INPUT|SELECT/.test(a.tagName) && a.closest('#rEquipe,#rConfig,#sheet'); };
const funcs = () => equipe.filter(u => u.papel === 'func' && !u.apagado).sort((a, b) => a.nome.localeCompare(b.nome));

function renderRH() {
  if (tabR === 'hoje') renderHoje(); else if (tabR === 'mes') renderMes(); else if (tabR === 'plan') renderPlan(); else if (tabR === 'docs') renderDocs(); else if (tabR === 'equipe') renderEquipe(); else renderConfig();
}
setInterval(() => { if (perfil?.papel === 'rh' && tabR === 'hoje') renderHoje(); }, 60000);

function renderHoje() {
  const hoje = dstr(new Date()), ontem = dstr(addD(new Date(), -1));
  const at = funcs().filter(u => u.ativo !== false);
  if (!at.length) { $('#rHoje').innerHTML = '<div class="card mut">Nenhum funcionário cadastrado ainda. Vá na aba <b>Equipe</b>.</div>'; return; }
  const linhas = at.map(u => {
    const rO = hojeRegs.find(r => r.uid === u.id && r.dia === ontem);
    const eO = rO?.marcas?.entrada?.ts?.toDate?.();
    const usaOntem = rO && eO && !rO.marcas.saida && Date.now() - eO.getTime() < 16 * 3600e3;
    const dia = usaOntem ? ontem : hoje;
    const reg = usaOntem ? rO : hojeRegs.find(r => r.uid === u.id && r.dia === hoje);
    const r = calcDia(u, dia, reg, geral);
    const M = r.M;
    let k = 'off', txt = r.status || 'Folga';
    if (r.falta) { k = 'bad'; txt = 'Falta'; }
    else if (M.saida) { txt = 'Saiu às ' + hm(M.saida); }
    else if (M.saida_janta && !M.volta_janta) { k = 'int'; txt = 'Na janta desde ' + hm(M.saida_janta); }
    else if (M.entrada) { k = 'on'; txt = 'Trabalhando desde ' + hm(M.entrada); }
    else if (r.feriado) txt = 'Feriado';
    else if (r.status === 'Não bateu ainda') { k = 'bad'; txt = 'Ainda não chegou'; }
    else if (r.folga) txt = 'Folga';
    else txt = 'Entra às ' + u.entrada;
    return { u, r, k, txt, dia, reg };
  });
  const ord = { on: 0, int: 1, bad: 2, off: 3 }; linhas.sort((a, b) => ord[a.k] - ord[b.k]);
  const n = k => linhas.filter(x => x.k === k).length;
  const ferHoje = !!feriadoDe(geral, hoje);
  const achaFunc = p => equipe.find(x => !x.apagado && p.usuario && String(x.usuario).toLowerCase() === p.usuario) || equipe.find(x => !x.apagado && x.nome.toLowerCase() === String(p.nome).toLowerCase());
  const senHtml = senhaPeds.length ? `<div class="card" style="margin-bottom:14px;border-color:var(--gold)"><h3>Pediram nova senha (${senhaPeds.length})</h3>
    ${senhaPeds.map(p => { const f = achaFunc(p); return `<div class="row" style="margin-top:10px"><div><h3>${esc(p.nome)}</h3><div class="sub">Usuário informado: ${esc(p.usuario || '—')}${f ? ' · cadastro: ' + esc(f.nome) : ' · <b style="color:var(--bad)">não achei o cadastro, confira na aba Equipe</b>'}</div></div>
    <div class="fact" style="margin:0">${f ? `<button class="btn sm" data-psok="${esc(p.id)}" data-psu="${esc(f.id)}">Gerar nova senha</button>` : ''}<button class="btn g sm" data-psx="${esc(p.id)}">Descartar</button></div></div>`; }).join('')}</div>` : '';
  const pedHtml = senHtml + (pedidos.length ? `<div class="card" style="margin-bottom:14px;border-color:var(--gold)"><h3>Esqueceram de bater o ponto (${pedidos.length})</h3>
    ${pedidos.map(p => `<div class="row" style="margin-top:10px"><div><h3>${esc(p.nome)}</h3><div class="sub">${dBr(p.dia)} · ${NOMES[p.tipo] || ''} às <b class="num">${esc(p.hora)}</b>${p.motivo ? ' · ' + esc(p.motivo) : ''}</div></div>
    <div class="fact" style="margin:0"><button class="btn sm" data-papr="${esc(p.id)}">Aprovar</button><button class="btn g sm" data-prec="${esc(p.id)}">Recusar</button></div></div>`).join('')}
    <p class="note">Ao aprovar, o horário entra no cartão marcado como "ajustado".</p></div>` : '');
  $('#rHoje').innerHTML = pedHtml + `<div class="card ferbox ${ferHoje ? 'on' : ''}"><div><b>${ferHoje ? 'Hoje está marcado como feriado' : 'Hoje é feriado?'}</b><span>${ferHoje ? 'Quem trabalhar recebe as horas com 100% a mais. Quem não vier não leva falta.' : 'Se for, toque no botão: as horas de hoje passam a valer 100% a mais.'}</span></div><button class="btn ${ferHoje ? 'g' : ''} sm" id="bFerHoje">${ferHoje ? 'Desmarcar' : 'Marcar hoje como feriado'}</button></div>
  <div class="kpis"><div class="kpi"><div class="big">${n('on')}</div><span>trabalhando</span></div><div class="kpi"><div class="big">${n('int')}</div><span>na janta</span></div><div class="kpi"><div class="big">${n('bad')}</div><span>faltando / atrasados</span></div></div>
  <div class="list">${linhas.map(({ u, r, k, txt, dia }) => `<div class="row"><div><h3>${esc(u.nome)}</h3><div class="sub">${TIPOS.filter(t => r.M[t]).map(t => CURTO[t] + ' ' + hm(r.M[t])).join(' · ') || 'Horário ' + esc(u.entrada) + '–' + esc(u.saida)}${r.atraso ? ' · <b style="color:var(--bad)">atraso ' + hmin(r.atraso) + '</b>' : ''}</div></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="pill p-${k}">${esc(txt)}</span><button class="btn g sm" data-corr="${esc(u.id)}" data-dia="${dia}">Corrigir</button><button class="btn g sm" data-atest="${esc(u.id)}">Atestado</button></div></div>`).join('')}</div>`;
}

// ----- fechamento do mês -----
let mesR = mesAtual(), selU = '', regsMes = {};
async function renderMes() {
  const box = $('#rMes');
  box.innerHTML = `<div class="bar"><div><label for="rM">Mês</label><input type="month" id="rM" value="${mesR}"></div>
    <div><label for="rU">Funcionário</label><select id="rU"><option value="">Todos (resumo)</option>${funcs().map(u => `<option value="${esc(u.id)}" ${u.id === selU ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></div></div>
    <div class="fact" style="margin:0 0 14px"><button class="btn sm" id="bEspelho">Espelho de ponto para assinar (PDF)</button><button class="btn g sm" id="bCsv">Baixar planilha</button><button class="btn g sm" id="bPrint">Imprimir resumo</button></div>
    <div id="rOut"><p class="mut">Calculando…</p></div>`;
  $('#rM').addEventListener('change', e => { mesR = e.target.value || mesAtual(); renderMes(); });
  $('#rU').addEventListener('change', e => { selU = e.target.value; desenhaMes(); });
  $('#bPrint').addEventListener('click', () => window.print());
  $('#bEspelho').addEventListener('click', () => imprimeEspelho(selU ? funcs().filter(u => u.id === selU) : calcTodos().map(x => x.u)));
  $('#bCsv').addEventListener('click', baixarCsv);
  try { await carregaMes(); desenhaMes(); } catch (err) { $('#rOut').innerHTML = `<p class="msg err">${esc(erroFb(err))}</p>`; }
}
async function carregaMes() {
  const q = await getDocs(query(collection(db, 'dias'), where('mes', '==', mesR)));
  regsMes = {}; q.forEach(d => { const x = d.data(); (regsMes[x.uid] ??= {})[x.dia] = { ...x, _id: d.id }; });
}
const periodoTxt = () => { const [y, m] = mesR.split('-').map(Number); const ult = new Date(y, m, 0).getDate(); const pg = quintoDiaUtil(mesR, geral); return `Período: 01/${pad(m)}/${y} a ${ult}/${pad(m)}/${y} · Pagamento até ${pad(pg.getDate())}/${pad(pg.getMonth() + 1)}/${pg.getFullYear()} (5º dia útil)`; };
const semSal = u => !(Number(u.salario) > 0);
const vbrl = (u, v) => semSal(u) ? '—' : brl(v);

// ----- planilha: uma pasta por funcionário -----
let planU = '', planAba = 'horas';
const dbr = s => String(s || '').split('-').reverse().join('/');
const fmtCpf = s => { const d = String(s || '').replace(/\D/g, ''); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : String(s || '').trim(); };
const n2 = v => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sitTxt = r => r.falta ? 'Falta' : r.abono ? 'Abonado' + (r.abono.motivo ? ' – ' + r.abono.motivo : '') : r.status === 'Incompleto' ? 'Sem saída' : r.status || '';
function valoresDia(u, r) {
  const vh = (Number(u.salario) || 0) / divisorHoras(geral);
  return {
    e50: (r.extra || 0) / 60 * vh * (1 + Number(geral.pct ?? 50) / 100),
    e100: (r.extra100 || 0) / 60 * vh * (1 + Number(geral.pctFeriado ?? 100) / 100),
    desc: ((r.atraso || 0) + (r.saiuAntes || 0)) / 60 * vh,
    falta: r.falta ? (Number(u.salario) || 0) / 30 : 0
  };
}
// linhas das duas planilhas (usadas na tela e no Excel)
function planHoras(u) {
  const { dias, t } = calcMes(u, mesR, regsMes[u.id] || {}, geral);
  const rows = dias.filter(r => !r.futuro && !r.antes).map(r => [dBr(r.dia), ...TIPOS.map(tp => hm(r.M?.[tp])), r.trab ? hmin(r.trab) : '', r.atraso ? hmin(r.atraso) : '', r.saiuAntes ? hmin(r.saiuAntes) : '', r.extra ? hmin(r.extra) : '', r.extra100 ? hmin(r.extra100) : '', sitTxt(r) + (r.ajuste ? ' (ajustado)' : '')]);
  return { cab: ['Dia', 'Entrada', 'Saída janta', 'Volta janta', 'Saída', 'Trabalhado', 'Atraso', 'Saiu antes', 'Extra 50%', 'Extra 100%', 'Situação'], rows, tot: ['Total', '', '', '', '', hmin(t.trab), hmin(t.atraso), hmin(t.saiuAntes), hmin(t.extra), hmin(t.extra100), `${t.faltas} falta(s) · ${t.trabalhados} dias trabalhados`], dias, t };
}
function planValores(u) {
  const { dias, t } = calcMes(u, mesR, regsMes[u.id] || {}, geral);
  const sal = Number(u.salario) || 0;
  const r2 = v => Math.round(v * 100) / 100;
  // [item, horas, valor numérico com sinal]
  const resumoNum = [
    ['Salário mensal', '', r2(sal)],
    [`Valor da hora (salário ÷ ${hmin(cargaMin(geral))})`, '', r2(t.valorHora)],
    ['Horas extras 50%', hmin(t.extra), r2(t.vExtra50)],
    ['Horas extras 100% (feriado/folga)', hmin(t.extra100), r2(t.vExtra100)],
    ['Atrasos', hmin(t.atraso), -r2(t.vAtraso)],
    ['Saídas antes do horário', hmin(t.saiuAntes), -r2(t.vSaiuAntes)],
    [`Faltas (${t.faltas} dia${t.faltas === 1 ? '' : 's'})`, '', -r2(t.vFaltas)],
    ['Bônus e prêmios', '', r2(t.vLancProv)],
    ['Descontos de consumo e outros', '', -r2(t.vLancDesc)],
    ['INSS', t.enc ? (t.enc.aliqInss * 100).toFixed(2).replace('.', ',') + '%' : '', -r2(t.vInss)],
    ['IRRF (imposto de renda)', '', -r2(t.vIrrf)],
    ['Total de extras e descontos', '', r2(t.saldo)],
    ['Valor líquido a receber', '', r2(sal + t.saldo)],
    ['FGTS do mês (8%, pago pela empresa, não desconta)', '', r2(t.vFgts)]
  ];
  const sinal = (v, k) => k < 2 || k >= 11 ? n2(v) : (v < 0 ? '− ' : '+ ') + n2(Math.abs(v));
  const resumo = resumoNum.map((r, k) => [r[0], r[1], sinal(r[2], k)]);
  const diasV = dias.filter(r => !r.futuro && !r.antes).map(r => ({ r, v: valoresDia(u, r) })).filter(x => x.v.e50 || x.v.e100 || x.v.desc || x.v.falta)
    .map(({ r, v }) => [dBr(r.dia), v.e50 ? n2(v.e50) : '', v.e100 ? n2(v.e100) : '', v.desc ? n2(v.desc) : '', v.falta ? n2(v.falta) : '', sitTxt(r)]);
  const diasNum = dias.filter(r => !r.futuro && !r.antes).map(r => ({ r, v: valoresDia(u, r) })).filter(x => x.v.e50 || x.v.e100 || x.v.desc || x.v.falta)
    .map(({ r, v }) => [dBr(r.dia), r2(v.e50) || '', r2(v.e100) || '', r2(v.desc) || '', r2(v.falta) || '', sitTxt(r)]);
  return { resumo, resumoNum, diasNum, cabDias: ['Dia', 'Extra 50% (R$)', 'Extra 100% (R$)', 'Desconto atraso/saída (R$)', 'Desconto falta (R$)', 'Situação'], diasV, t, sal };
}
async function renderPlan() {
  $('#rPlan').innerHTML = `<div class="bar"><div><label for="pM">Mês</label><input type="month" id="pM" value="${mesR}"></div></div>
    <div class="fact" style="margin:0 0 14px"><button class="btn sm" id="pXlsAll">Baixar Excel de todos (uma aba por funcionário)</button><button class="btn g sm" id="pHolAll">Holerites de todos (2 vias)</button></div>
    <div id="pOut"><p class="mut">Carregando…</p></div>`;
  $('#pM').addEventListener('change', e => { mesR = e.target.value || mesAtual(); renderPlan(); });
  $('#pHolAll').addEventListener('click', () => imprimeHolerite(funcs().filter(u => u.ativo !== false || (regsMes[u.id] && Object.keys(regsMes[u.id]).length))));
  $('#pXlsAll').addEventListener('click', () => baixaExcel(funcs().filter(u => u.ativo !== false || (regsMes[u.id] && Object.keys(regsMes[u.id]).length)), `ponto_${mesR}_todos.xlsx`));
  try { await carregaMes(); desenhaPlan(); } catch (err) { $('#pOut').innerHTML = `<p class="msg err">${esc(erroFb(err))}</p>`; }
}
function desenhaPlan() {
  const lista = funcs().filter(u => u.ativo !== false || (regsMes[u.id] && Object.keys(regsMes[u.id]).length));
  const u = planU && lista.find(x => x.id === planU);
  if (!u) {
    planU = '';
    $('#pOut').innerHTML = lista.length ? `<p class="mut" style="margin:0 0 10px">Toque na pasta do funcionário para ver as planilhas de horários e de valores de ${esc(nomeMes(mesR))}.</p>
    <div class="pastas">${lista.map(x => { const { t } = calcMes(x, mesR, regsMes[x.id] || {}, geral); return `<button class="pasta" data-pasta="${esc(x.id)}"><span class="ico"></span><b>${esc(x.nome)}</b><small>${t.trabalhados} dias · ${t.faltas} falta${t.faltas === 1 ? '' : 's'} · extra ${hmin(t.extra + t.extra100)}</small><small class="vl">${semSal(x) ? 'sem salário cadastrado' : 'Total ' + brl((Number(x.salario) || 0) + t.saldo)}</small></button>`; }).join('')}</div>` : '<div class="card mut">Nenhum funcionário cadastrado.</div>';
    return;
  }
  const H = planHoras(u), V = planValores(u);
  const tab = (cab, rows, tot, cls = '') => `<div class="scroll"><table class="plan ${cls}"><thead><tr>${cab.map((c, k) => `<th class="${k ? 'r' : ''}">${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => r.html || `<tr>${r.map((c, k) => `<td class="${k ? 'r num' : 'num'}">${esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cab.length}" class="mut">Nada neste mês.</td></tr>`}</tbody>${tot ? `<tfoot><tr>${tot.map((c, k) => `<td class="${k ? 'r num' : ''}">${esc(c)}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
  const horasRows = H.dias.filter(r => !r.futuro && !r.antes).map(r => ({ html: `<tr class="click ${r.falta ? 'falta' : ''}" data-pu="${esc(u.id)}" data-pd="${r.dia}"><td class="num">${dBr(r.dia)}${r.feriado ? ' <span class="pill p-int">feriado</span>' : ''}</td>${TIPOS.map(tp => `<td class="r num">${hm(r.M?.[tp])}</td>`).join('')}<td class="r num">${r.trab ? hmin(r.trab) : ''}</td><td class="r num">${r.atraso ? hmin(r.atraso) : ''}</td><td class="r num">${r.saiuAntes ? hmin(r.saiuAntes) : ''}</td><td class="r num">${r.extra ? hmin(r.extra) : ''}</td><td class="r num">${r.extra100 ? hmin(r.extra100) : ''}</td><td class="r">${esc(sitTxt(r))}${r.ajuste ? ' <span class="pill p-int">ajustado</span>' : ''}</td><td><button class="btn g sm">Editar</button></td></tr>` }));
  $('#pOut').innerHTML = `<button class="link inl" id="pVolta" style="font-size:16px;padding:6px 0">← Todas as pastas</button>
  <h3 style="margin:6px 0 2px">📁 ${esc(u.nome)}</h3><p class="mut" style="margin:0 0 4px">${esc(nomeMes(mesR))} · horário ${esc(u.entrada)}–${esc(u.saida)}</p><p class="periodo">${periodoTxt()}</p>
  <div class="subtabs"><button data-pa="horas" class="${planAba === 'horas' ? 'on' : ''}">Horários</button><button data-pa="valores" class="${planAba === 'valores' ? 'on' : ''}">Pagamento</button><button data-pa="docs" class="${planAba === 'docs' ? 'on' : ''}">Holerites e documentos</button></div>
  <div class="doisbt"><button class="btn" id="pEsp">🕒 Cartão de ponto</button><button class="btn" id="pHol">💵 Holerite</button></div>
  <div class="fact" style="margin:0 0 12px"><button class="btn g sm" id="pXlsUm">Baixar Excel deste funcionário</button></div>
  ${planAba === 'docs' ? `<div class="card" style="margin-bottom:12px"><p class="mut" style="margin:0 0 8px">Gera o espelho e o holerite de ${esc(nomeMes(mesR))} desta pessoa como rascunho. Depois abra, confira e toque em Enviar.</p><button class="btn sm" id="pGera">Gerar rascunho de ${esc(nomeMes(mesR))}</button><div class="msg" id="pgMsg"></div></div><div id="pDocs"><p class="mut">Carregando documentos…</p></div>` : planAba === 'horas' ? tab([...H.cab, ''], horasRows, [...H.tot, '']) + '<p class="note">Toque em Editar para corrigir um horário.</p>'
    : (semSal(u) ? '<div class="card mut" style="margin-bottom:12px">Cadastre o salário deste funcionário na aba Equipe para calcular os valores.</div>' : '') + cardLanc(u) +
      tab(['Item', 'Horas', 'Valor (R$)'], V.resumo.map((r, k) => k >= V.resumo.length - 2 ? { html: `<tr class="tot"><td>${esc(r[0])}</td><td class="r num">${esc(r[1])}</td><td class="r num"><b>${esc(r[2])}</b></td></tr>` } : r), null, 'valores') +
      '<h3 style="margin:16px 0 6px;font-size:16px">Dia a dia</h3>' + tab(V.cabDias, V.diasV, null) +
      '<p class="note">Valor estimado para conferência do contador. Hora extra +50%; feriado e folga trabalhada +100%; falta = 1/30 do salário. Sem adicional noturno.</p>'}`;
  if (planAba === 'docs') pastaDocs(u);
}
// bônus, prêmios e descontos de consumo do mês (editáveis pelo RH)
function cardLanc(u) {
  const it = lancDoMes(u, mesR);
  return `<div class="card" style="margin-bottom:14px"><h3 style="font-size:17px">Bônus, prêmios e descontos de ${esc(nomeMes(mesR))}</h3>
  <p class="mut" style="margin:4px 0 10px">O que lançar aqui entra no holerite deste mês.</p>
  ${it.length ? it.map((x, i) => { const [nome, s] = LANC_TIPOS[x.k]; return `<div class="mk"><span>${esc(nome)}${x.d ? ' – ' + esc(x.d) : ''}</span><span class="fact" style="margin:0;align-items:center"><b class="num" style="color:${s > 0 ? 'var(--ok)' : 'var(--bad)'}">${s > 0 ? '+' : '−'} ${n2(x.v)}</b><button class="btn g sm" data-ledit="${i}">Editar</button><button class="btn g sm" data-ldel="${i}" style="color:var(--bad)">✕</button></span></div>`; }).join('') : '<p class="mut" style="margin:0 0 8px">Nada lançado neste mês.</p>'}
  <div class="grid2" style="margin-top:10px"><div><label for="lTipo">Tipo</label><select id="lTipo">${Object.entries(LANC_TIPOS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></div>
  <div><label for="lValor">Valor (R$)</label><input id="lValor" type="text" inputmode="decimal" placeholder="0,00"></div>
  <div style="grid-column:1/-1"><label for="lDesc">Descrição (opcional)</label><input id="lDesc" maxlength="60" placeholder="ex.: meta de vendas, lanche no dia 10"></div></div>
  <input type="hidden" id="lIdx" value=""><div class="msg err" id="lMsg"></div><div class="fact"><button class="btn sm" id="lAdd">Adicionar</button></div></div>`;
}
async function salvaLanc(u, lista) {
  await updateDoc(doc(db, 'users', u.id), { ['lanc.' + lancChave(mesR)]: lista });
  u.lanc = { ...(u.lanc || {}), [lancChave(mesR)]: lista };
}
let docsPasta = [];
async function pastaDocs(u) {
  try {
    const q = await getDocs(query(collection(db, 'documentos'), where('uid', '==', u.id)));
    docsPasta = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.mes.localeCompare(a.mes) || a.tipo.localeCompare(b.tipo));
  } catch (err) { $('#pDocs').innerHTML = `<p class="msg err">${esc(erroFb(err))}</p>`; return; }
  const meses = [...new Set(docsPasta.map(d => d.mes))];
  $('#pDocs').innerHTML = meses.length ? meses.map(m => `<div class="card" style="margin-bottom:10px"><h3 style="margin-bottom:4px">${esc(nomeMes(m).replace(/^./, c => c.toUpperCase()))}</h3>${docsPasta.filter(d => d.mes === m).map(d => `<div class="mk"><span>${TIPO_DOC[d.tipo]}</span><span class="fact" style="margin:0;align-items:center">${statusDoc(d)}<button class="btn g sm" data-pdoc="${esc(d.id)}">Abrir</button></span></div>`).join('')}</div>`).join('')
    : '<div class="card mut">Nenhum holerite ou espelho gerado ainda para esta pessoa. Use os botões Cartão de ponto e Holerite acima.</div>';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pdoc]'); if (b) abreDocRH(docsPasta.find(d => d.id === b.dataset.pdoc), b); });
// monta o documento com os dados de agora (função, salário, horários) para o mês pedido
async function htmlAtual(uid, mes, tipo, uNovo) {
  const ant = mesR; mesR = mes;
  try {
    await carregaMes(); const u = uNovo || equipe.find(x => x.id === uid);
    if (!u || (tipo === 'holerite' && semSal(u))) return null;
    const { t } = calcMes(u, mes, regsMes[u.id] || {}, geral);
    return { u, t, html: tipo === 'holerite' ? holeriteVia(u, '%%VIA%%') : espelhoHTML(u) };
  } finally { if (ant !== mes) { mesR = ant; await carregaMes(); } }
}
// depois de editar o cadastro: refaz os documentos dessa pessoa que ninguém assinou ainda
async function atualizaDocsDe(u) {
  let n = 0;
  try {
    const q = await getDocs(query(collection(db, 'documentos'), where('uid', '==', u.id)));
    for (const x of q.docs) {
      const d = x.data(); if (d.assinFunc || d.assinRH) continue;
      const r = await htmlAtual(u.id, d.mes, d.tipo, u);
      if (r && (r.html !== d.html || u.nome !== d.nome)) { await updateDoc(x.ref, { html: r.html, nome: u.nome, atualizado: serverTimestamp() }); n++; }
    }
  } catch (err) { }
  return n;
}
// RH abrindo um documento: se ninguém assinou ainda, atualiza sozinho antes de mostrar
async function abreDocRH(d, botao) {
  if (!d) return;
  if (!d.assinFunc && !d.assinRH) {
    const txt = botao?.textContent; if (botao) { botao.disabled = true; botao.textContent = 'Abrindo…'; }
    try { const r = await htmlAtual(d.uid, d.mes, d.tipo); if (r?.t?.incompletos) d = { ...d, _inc: r.t.incompletos }; if (r && (r.html !== d.html || r.u.nome !== d.nome)) { await updateDoc(doc(db, 'documentos', d.id), { html: r.html, nome: r.u.nome, atualizado: serverTimestamp() }); d = { ...d, html: r.html, nome: r.u.nome }; } }
    catch (err) { d = { ...d, _erro: 'Não consegui atualizar este documento agora (' + erroFb(err) + '). Toque em "Atualizar com os horários atuais".' }; }
    finally { if (botao) { botao.disabled = false; botao.textContent = txt; } }
  }
  abreDoc(d, 'rh');
}
// botões da pasta: abre o cartão de ponto ou o holerite do mês na hora (cria o rascunho se ainda não existe)
async function abrePastaDoc(tipo, botao) {
  const u = equipe.find(x => x.id === planU); if (!u) return;
  if (tipo === 'holerite' && semSal(u)) { aviso('Cadastre o salário na aba Equipe (botão Editar) para gerar o holerite.'); return; }
  const txt = botao.textContent; botao.disabled = true; botao.textContent = 'Abrindo…';
  try {
    const id = `${u.id}_${mesR}_${tipo}`;
    const s2 = await getDoc(doc(db, 'documentos', id));
    if (s2.exists()) { botao.disabled = false; botao.textContent = txt; await abreDocRH({ id, ...s2.data() }, botao); return; }
    const r = await htmlAtual(u.id, mesR, tipo);
    await setDoc(doc(db, 'documentos', id), { uid: u.id, nome: u.nome, mes: mesR, tipo, html: r.html, criado: serverTimestamp(), por: perfil.id, status: 'rascunho', enviado: false, assinFunc: null, assinFuncEm: null, assinFuncDevice: null, assinRH: null, assinRHEm: null, assinRHNome: null });
    abreDoc({ ...(await recarregaDoc(id)), _inc: r.t?.incompletos || 0 }, 'rh');
    if (planAba === 'docs' && $('#pDocs')) pastaDocs(u);
  } catch (err) { aviso(erroFb(err)); }
  finally { botao.disabled = false; botao.textContent = txt; }
}
$('#rPlan').addEventListener('click', e => {
  const pa = e.target.closest('[data-pasta]'); if (pa) { planU = pa.dataset.pasta; planAba = 'horas'; desenhaPlan(); scrollTo({ top: 0 }); return; }
  if (e.target.id === 'pVolta') { planU = ''; desenhaPlan(); return; }
  const sb = e.target.closest('[data-pa]'); if (sb) { planAba = sb.dataset.pa; desenhaPlan(); return; }
  if (e.target.id === 'lAdd' || e.target.closest('[data-ldel]') || e.target.closest('[data-ledit]')) {
    const u = equipe.find(x => x.id === planU); if (!u) return;
    const lista = [...lancDoMes(u, mesR)];
    const ed = e.target.closest('[data-ledit]');
    if (ed) { const x = lista[+ed.dataset.ledit]; $('#lTipo').value = x.k; $('#lValor').value = String(x.v).replace('.', ','); $('#lDesc').value = x.d || ''; $('#lIdx').value = ed.dataset.ledit; $('#lAdd').textContent = 'Salvar alteração'; $('#lValor').focus(); return; }
    const del = e.target.closest('[data-ldel]');
    (async () => {
      try {
        if (del) { if (!confirm('Tirar este lançamento do holerite?')) return; lista.splice(+del.dataset.ldel, 1); }
        else {
          const v = Math.round(parseFloat(String($('#lValor').value).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) * 100) / 100;
          if (!(v > 0)) { $('#lMsg').textContent = 'Informe um valor maior que zero.'; return; }
          const item = { k: $('#lTipo').value, d: $('#lDesc').value.trim().slice(0, 60), v };
          const idx = $('#lIdx').value; if (idx !== '') lista[+idx] = item; else lista.push(item);
        }
        await salvaLanc(u, lista); desenhaPlan(); aviso('Lançamento salvo. Abra o Holerite para conferir.');
      } catch (err) { const m = $('#lMsg'); if (m) m.textContent = erroFb(err); }
    })();
    return;
  }
  if (e.target.id === 'pXlsUm') { const u = equipe.find(x => x.id === planU); baixaExcel([u], `ponto_${mesR}_${u.nome.replace(/\s+/g, '_')}.xlsx`); return; }
  const bt = e.target.closest('#pEsp, #pHol'); if (bt) { abrePastaDoc(bt.id === 'pHol' ? 'holerite' : 'espelho', bt); return; }
  if (e.target.id === 'pGera') { e.target.disabled = true; geraDocs([equipe.find(x => x.id === planU)]); return; }
  const tr = e.target.closest('tr[data-pu]'); if (tr) abreAjuste(tr.dataset.pu, tr.dataset.pd);
});
// Excel de verdade (.xlsx), carregando a biblioteca só quando precisa
let xlsxLib = null;
const nomeCurto = n => { const p = n.trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1] : p[0]; };
function carregaXlsx() {
  if (xlsxLib) return xlsxLib;
  xlsxLib = new Promise((ok, falha) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; sc.onload = () => ok(window.XLSX); sc.onerror = () => { xlsxLib = null; falha(new Error('xlsx')); }; document.head.appendChild(sc); });
  return xlsxLib;
}
async function baixaExcel(lista, nome) {
  if (!lista.length) { aviso('Nenhum funcionário para baixar.'); return; }
  aviso('Preparando o Excel…');
  let X; try { X = await carregaXlsx(); } catch (e) { aviso('Não deu para gerar o Excel agora. Confira a internet e tente de novo.'); return; }
  const wb = X.utils.book_new(), usados = new Set();
  const nomeAba = (base, suf) => { let b = (base.replace(/[\[\]:*?\/\\]/g, '').slice(0, 31 - suf.length - 1) + ' ' + suf).trim(), k = 2; while (usados.has(b)) b = b.slice(0, 28) + ' ' + k++; usados.add(b); return b; };
  for (const u of lista) {
    const H = planHoras(u), V = planValores(u);
    const titulo = [`Espetaria do Chef – ${u.nome} – ${nomeMes(mesR)}`];
    const s1 = X.utils.aoa_to_sheet([titulo, [], H.cab, ...H.rows, H.tot]);
    s1['!cols'] = [{ wch: 11 }, ...Array(9).fill({ wch: 11 }), { wch: 30 }];
    X.utils.book_append_sheet(wb, s1, nomeAba(nomeCurto(u.nome), 'Horas'));
    const s2 = X.utils.aoa_to_sheet([titulo, [], ['Item', 'Horas', 'Valor (R$)'], ...V.resumoNum, [], ['Dia a dia'], V.cabDias, ...V.diasNum]);
    for (const k of Object.keys(s2)) if (k[0] !== '!' && typeof s2[k].v === 'number') s2[k].z = '#,##0.00';
    s2['!cols'] = [{ wch: 34 }, { wch: 12 }, { wch: 16 }, { wch: 22 }, { wch: 18 }, { wch: 28 }];
    X.utils.book_append_sheet(wb, s2, nomeAba(nomeCurto(u.nome), 'Valores'));
  }
  X.writeFile(wb, nome); aviso('');
}
function baixa(linhas, nome) {
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  const csv = '\ufeff' + linhas.map(l => l.map(q).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// ===== documentos guardados e assinatura no celular =====
const fmtTs = ts => { const d = ts?.toDate?.(); return d ? d.toLocaleDateString('pt-BR') + ' às ' + hm(d) : ''; };
function comAssinaturas(html, d) {
  const img = (src, quem, em) => `<img class="sigimg" src="${src}" alt="assinatura"><em class="sigtxt">Assinado eletronicamente por ${esc(quem)} em ${esc(em)}</em>`;
  return html
    .replace(/<i class="sig" data-k="func"><\/i>/g, d.assinFunc && String(d.assinFunc).startsWith('data:image/') ? img(d.assinFunc, d.nome, fmtTs(d.assinFuncEm)) : '')
    .replace(/<i class="sig" data-k="rh"><\/i>/g, d.assinRH && String(d.assinRH).startsWith('data:image/') ? img(d.assinRH, d.assinRHNome || 'RH', fmtTs(d.assinRHEm)) : '')
    .replace(/<i class="sig" data-k="data"><\/i>/g, d.assinFuncEm ? `<em class="sigdata">${esc(fmtTs(d.assinFuncEm).split(' ')[0])}</em>` : '');
}
function docParaImprimir(d) {
  if (d.tipo === 'holerite') return `<section class="holpag">${comAssinaturas(d.html.replace('%%VIA%%', 'Via do empregador'), d)}${CORTE}${comAssinaturas(d.html.replace('%%VIA%%', 'Via do funcionário'), d)}</section>`;
  return comAssinaturas(d.html, d);
}
function imprimeHTML(html) {
  let box = $('#print'); if (!box) { box = document.createElement('div'); box.id = 'print'; document.body.appendChild(box); }
  box.innerHTML = html; document.body.classList.add('imp');
  const fim = () => { document.body.classList.remove('imp'); removeEventListener('afterprint', fim); };
  addEventListener('afterprint', fim);
  setTimeout(() => { window.print(); setTimeout(fim, 1500); }, 300);
}
const TIPO_DOC = { espelho: 'Espelho de ponto', holerite: 'Holerite (recibo de pagamento)' };
const ehRasc = d => d.enviado !== true && !d.assinFunc;
const statusDoc = d => ehRasc(d) ? '<span class="pill p-off">Rascunho (não enviado)</span>' : d.assinFunc ? `<span class="pill p-on">Assinado em ${esc(fmtTs(d.assinFuncEm))}</span>` : '<span class="pill p-int">Aguardando assinatura</span>';
// quadro para assinar com o dedo
function padAssinatura(box) {
  box.innerHTML = '<canvas class="pad"></canvas><div class="fact" style="margin-top:6px"><button type="button" class="btn g sm" data-limpa>Limpar</button><span class="mut" style="font-size:13px;align-self:center">Assine com o dedo dentro do quadro</span></div>';
  const c = box.querySelector('canvas'), r = window.devicePixelRatio || 1;
  const W = box.clientWidth || 320, H = 170;
  c.width = W * r; c.height = H * r; c.style.width = W + 'px'; c.style.height = H + 'px';
  const g = c.getContext('2d'); g.scale(r, r); g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#111';
  let des = false, usado = false, ult = null;
  const pt = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  c.addEventListener('pointerdown', e => { des = true; ult = pt(e); c.setPointerCapture(e.pointerId); e.preventDefault(); });
  c.addEventListener('pointermove', e => { if (!des) return; const p = pt(e); g.beginPath(); g.moveTo(...ult); g.lineTo(...p); g.stroke(); ult = p; usado = true; e.preventDefault(); });
  const solta = () => { des = false; }; c.addEventListener('pointerup', solta); c.addEventListener('pointercancel', solta);
  box.querySelector('[data-limpa]').addEventListener('click', () => { g.clearRect(0, 0, W, H); usado = false; });
  return {
    vazio: () => !usado,
    imagem: () => { // reduz para economizar espaço
      const o = document.createElement('canvas'); const k = Math.min(1, 480 / W); o.width = Math.round(W * k); o.height = Math.round(H * k);
      const og = o.getContext('2d'); og.fillStyle = '#fff'; og.fillRect(0, 0, o.width, o.height); og.drawImage(c, 0, 0, o.width, o.height);
      return o.toDataURL('image/jpeg', 0.7);
    }
  };
}
let docAberto = null, padAtual = null;
function abreDoc(d, modo) {
  docAberto = d; padAtual = null;
  const html = d.tipo === 'holerite' ? comAssinaturas(d.html.replace('%%VIA%%', modo === 'rh' ? 'Via do empregador' : 'Via do funcionário'), d) : comAssinaturas(d.html, d);
  const podeFunc = modo === 'func' && !d.assinFunc && d.enviado === true;
  const assinadoAviso = modo === 'rh' && d.assinFunc ? '<p class="mut" style="margin:0 0 8px">Já assinado pelo funcionário: fica guardado e não pode ser estornado.</p>' : '';
  const podeRH = modo === 'rh' && d.tipo === 'espelho' && !d.assinRH && d.enviado === true;
  const rasc = ehRasc(d);
  $('#sheet').innerHTML = `<h3>${TIPO_DOC[d.tipo]} · ${esc(nomeMes(d.mes))}</h3><p style="margin:4px 0 10px">${statusDoc(d)}${d.assinRH ? ' <span class="pill p-on">Empregador assinou</span>' : ''}</p>
  ${modo === 'rh' && rasc ? '<p class="msg" style="background:#2a2a3d;border-radius:10px;padding:8px 10px;margin:0 0 8px">Rascunho: só o RH está vendo. Confira e toque em <b>Enviar para assinatura</b>.</p>' : ''}
  ${assinadoAviso}
  ${modo === 'rh' && d._erro ? `<p class="msg err" style="margin:0 0 8px">${esc(d._erro)}</p>` : ''}
  ${modo === 'rh' && !d.assinFunc ? (() => { const uu = equipe.find(x => x.id === d.uid); return uu ? `<div class="funbox"><label for="docFun">Função / cargo de ${esc(uu.nome.split(' ')[0])}</label><div class="fact" style="margin:4px 0 0;flex-wrap:nowrap"><input id="docFun" list="qFunL2" maxlength="60" value="${esc(uu.funcao || '')}" placeholder="ex.: Garçonete" style="flex:1"><button class="btn sm" id="docFunOk" type="button">Salvar</button></div>${uu.funcao ? '' : '<small style="color:#ffb020">Sem função cadastrada: no documento aparece “—”.</small>'}<datalist id="qFunL2"><option value="Garçom"><option value="Garçonete"><option value="Auxiliar de cozinha"><option value="Cozinheiro(a)"><option value="Churrasqueiro"><option value="Caixa"><option value="Atendente"><option value="Auxiliar de limpeza"><option value="Gerente"></datalist></div>` : ''; })() : ''}
  ${modo === 'rh' && d._inc && !d.assinFunc ? `<p class="confp-av" style="font-size:15px">⚠️ ${d._inc} dia${d._inc > 1 ? 's' : ''} com ponto incompleto (faltou bater alguma marcação). Esses dias contam só as horas registradas. Corrija na Planilha → Horários antes de enviar.</p>` : ''}
  <div class="papelbox"><div class="papelwrap"><div class="papel">${html}</div></div></div>
  ${podeFunc ? `<p class="mut" style="margin:12px 0 6px">Confira tudo. Se estiver certo, assine abaixo. Se algo estiver errado, não assine e fale com o RH.</p><div id="padBox"></div>
    <label style="display:flex;gap:8px;align-items:center;color:var(--ink);margin-top:10px"><input type="checkbox" id="docOk"> Conferi e concordo com ${d.tipo === 'holerite' ? 'os valores' : 'os horários'} deste documento</label>` : ''}
  ${podeRH ? `<p class="mut" style="margin:12px 0 6px">Assinatura do empregador (opcional):</p><div id="padBox"></div>` : ''}
  <div class="msg err" id="docMsg"></div>
  <div class="fact">${podeFunc ? '<button class="btn" id="docAssina">Assinar</button>' : ''}${modo === 'rh' && rasc ? '<button class="btn" id="docEnvia">Enviar para assinatura</button><button class="btn g" id="docAtualiza">Atualizar com os horários atuais</button>' : ''}${podeRH ? '<button class="btn" id="docAssinaRH">Assinar como empregador</button>' : ''}<button class="btn g" id="docPrint">Imprimir / PDF</button>${modo === 'rh' && !rasc && !d.assinFunc ? '<button class="btn g" id="docEstorna" style="color:var(--bad)">Estornar (cancelar envio)</button>' : ''}${modo === 'rh' && rasc ? '<button class="btn g" id="docExclui" style="color:var(--bad)">Excluir rascunho</button>' : ''}<button type="button" class="btn g" id="ajX">Fechar</button></div>`;
  $('#sheet').classList.add('grande');
  $('#modal').classList.remove('hide');
  // encolhe a folha para caber na tela (transform mantém as linhas da tabela visíveis no iPhone)
  const pap = $('#sheet .papel'), wrap = $('#sheet .papelwrap');
  const k = Math.min(1, ($('#sheet .papelbox').clientWidth - 2) / 760);
  pap.style.transform = `scale(${k})`; wrap.style.width = Math.ceil(760 * k) + 'px';
  const alt = () => { wrap.style.height = Math.ceil(pap.getBoundingClientRect().height) + 'px'; }; alt(); setTimeout(alt, 400);
  if (podeFunc || podeRH) padAtual = padAssinatura($('#padBox'));
}
async function recarregaDoc(id) { const s2 = await getDoc(doc(db, 'documentos', id)); return s2.exists() ? { id: s2.id, ...s2.data() } : null; }
function atualizaListasRH() { if (tabR === 'docs') renderDocs(); else if (tabR === 'plan' && planU) { const u = equipe.find(x => x.id === planU); if (u && $('#pDocs')) pastaDocs(u); } }
document.addEventListener('click', async e => {
  const id = e.target.id;
  if (id === 'docFunOk' && docAberto) {
    const d = docAberto, f = $('#docFun').value.trim(), b = e.target; b.disabled = true; b.textContent = 'Salvando…';
    try {
      await updateDoc(doc(db, 'users', d.uid), { funcao: f });
      const uu = equipe.find(x => x.id === d.uid); if (uu) uu.funcao = f;
      await atualizaDocsDe({ ...uu, funcao: f, id: d.uid });
      const novo = await recarregaDoc(d.id); abreDoc(novo || d, 'rh');
      const mm = $('#docMsg'); mm.className = 'msg okt'; mm.textContent = 'Função salva e documento atualizado.';
    } catch (err) { b.disabled = false; b.textContent = 'Salvar'; $('#docMsg').className = 'msg err'; $('#docMsg').textContent = erroFb(err); }
    return;
  }
  if (['docEnvia', 'docEstorna', 'docExclui', 'docAtualiza'].includes(id) && docAberto) {
    const d = docAberto, ref = doc(db, 'documentos', d.id), m = $('#docMsg');
    if (id === 'docEstorna' && d.assinFunc) return;
    if (id === 'docEstorna' && !confirm(`Estornar ${TIPO_DOC[d.tipo].toLowerCase()} de ${d.nome}? Ele some do app do funcionário e volta a ser rascunho.`)) return;
    if (id === 'docExclui' && !confirm('Excluir este rascunho?')) return;
    e.target.disabled = true;
    try {
      if (id === 'docEnvia') await updateDoc(ref, { enviado: true, enviadoEm: serverTimestamp(), status: 'aguardando' });
      if (id === 'docEstorna') { const atual = await recarregaDoc(d.id); if (!atual || atual.assinFunc) { abreDoc(atual || d, 'rh'); const mm = $('#docMsg'); mm.className = 'msg err'; mm.textContent = 'O funcionário já assinou: não dá para estornar.'; return; } await updateDoc(ref, { enviado: false, status: 'estornado', estornadoEm: serverTimestamp(), estornadoPor: perfil.id, assinRH: null, assinRHEm: null, assinRHNome: null }); }
      if (id === 'docExclui') { await deleteDoc(ref); fechaModal(); aviso('Rascunho excluído.'); atualizaListasRH(); return; }
      if (id === 'docAtualiza') {
        const mesAnt = mesR; mesR = d.mes; await carregaMes();
        const u = equipe.find(x => x.id === d.uid); if (!u) throw { code: 'sem-cadastro' };
        await updateDoc(ref, { html: d.tipo === 'holerite' ? holeriteVia(u, '%%VIA%%') : espelhoHTML(u), atualizado: serverTimestamp() });
        mesR = mesAnt;
      }
      const novo = await recarregaDoc(d.id); abreDoc(novo, 'rh');
      const mm = $('#docMsg'); mm.className = 'msg okt'; mm.textContent = id === 'docEnvia' ? `Enviado! Já aparece no app de ${d.nome.split(' ')[0]}.` : id === 'docEstorna' ? 'Estornado: saiu do app do funcionário e voltou a ser rascunho.' : 'Documento atualizado com os horários atuais.';
      atualizaListasRH();
    } catch (err) { e.target.disabled = false; m.textContent = err.code === 'sem-cadastro' ? 'Cadastro do funcionário não encontrado.' : erroFb(err); }
    return;
  }
  if (e.target.id === 'docPrint' && docAberto) { fechaModal(); imprimeHTML(docParaImprimir(docAberto)); return; }
  if ((e.target.id === 'docAssina' || e.target.id === 'docAssinaRH') && docAberto && padAtual) {
    const m = $('#docMsg'); const func = e.target.id === 'docAssina';
    if (func && !$('#docOk').checked) { m.textContent = 'Marque a caixa confirmando que conferiu o documento.'; return; }
    if (padAtual.vazio()) { m.textContent = 'Faça a sua assinatura no quadro.'; return; }
    e.target.disabled = true;
    const img = padAtual.imagem();
    try {
      const ref = doc(db, 'documentos', docAberto.id);
      if (func) await updateDoc(ref, { assinFunc: img, assinFuncEm: serverTimestamp(), assinFuncDevice: DEVICE || 'sem-id', status: 'assinado' });
      else await updateDoc(ref, { assinRH: img, assinRHEm: serverTimestamp(), assinRHNome: perfil.nome });
      const s2 = await getDoc(ref); abreDoc({ id: s2.id, ...s2.data() }, func ? 'func' : 'rh');
      $('#docMsg').className = 'msg okt'; $('#docMsg').textContent = 'Assinatura salva.';
      if (func) meusDocs(); else if (tabR === 'docs') renderDocs();
    } catch (err) { e.target.disabled = false; m.textContent = erroFb(err); }
  }
});

// ----- funcionário: aba Documentos -----
let docsFunc = [];
async function meusDocs() {
  const box = $('#fDocs'); if (!box) return;
  try {
    const q = await getDocs(query(collection(db, 'documentos'), where('uid', '==', perfil.id), where('enviado', '==', true)));
    docsFunc = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.mes.localeCompare(a.mes) || a.tipo.localeCompare(b.tipo));
  } catch (err) { box.innerHTML = `<p class="msg err">${esc(erroFb(err))}</p>`; return; }
  const pend = docsFunc.filter(d => !d.assinFunc).length;
  const tb = $('#tabsF [data-t=docs]'); if (tb) tb.textContent = pend ? `Documentos (${pend})` : 'Documentos';
  box.innerHTML = docsFunc.length ? `<div class="list">${docsFunc.map(d => `<div class="row"><div><h3>${TIPO_DOC[d.tipo]}</h3><div class="sub">${esc(nomeMes(d.mes))}</div></div><div class="fact" style="margin:0;align-items:center">${statusDoc(d)}<button class="btn ${d.assinFunc ? 'g' : ''} sm" data-fdoc="${esc(d.id)}">${d.assinFunc ? 'Ver' : 'Abrir e assinar'}</button></div></div>`).join('')}</div>`
    : '<div class="card mut">Nenhum documento ainda. No fim do mês o RH envia aqui o seu espelho de ponto e o holerite para você conferir e assinar.</div>';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-fdoc]'); if (b) abreDoc(docsFunc.find(d => d.id === b.dataset.fdoc), 'func'); });

// ----- RH: aba Arquivo -----
let docsMes = [];
async function renderDocs() {
  const box = $('#rDocs');
  box.innerHTML = `<div class="bar"><div><label for="dM">Mês</label><input type="month" id="dM" value="${mesR}"></div></div>
  <div class="card" style="margin-bottom:14px"><h3>Documentos do mês</h3><p class="mut" style="margin:6px 0 10px"><b>1.</b> Gere os rascunhos (só o RH vê). <b>2.</b> Abra cada um e confira. <b>3.</b> Toque em <b>Enviar</b> em cada um, ou em <b>Enviar todos os rascunhos</b>. Se algo sair errado depois, abra e toque em <b>Estornar</b>.</p>
  <div class="fact" style="margin:0"><button class="btn" id="dGera">Gerar rascunhos do mês</button><button class="btn g" id="dEnviaTodos">Enviar todos os rascunhos</button></div><div class="msg" id="dMsg"></div></div>
  <div id="dOut"><p class="mut">Carregando…</p></div>`;
  $('#dM').addEventListener('change', e => { mesR = e.target.value || mesAtual(); renderDocs(); });
  $('#dGera').addEventListener('click', () => geraDocs());
  $('#dEnviaTodos').addEventListener('click', async e => {
    const rs = docsMes.filter(ehRasc);
    if (!rs.length) { $('#dMsg').className = 'msg'; $('#dMsg').textContent = 'Não há rascunhos para enviar.'; return; }
    if (!confirm(`Enviar ${rs.length} documento(s) para os funcionários assinarem? Confira antes se estão certos.`)) return;
    e.target.disabled = true;
    try { for (const d of rs) await updateDoc(doc(db, 'documentos', d.id), { enviado: true, enviadoEm: serverTimestamp(), status: 'aguardando' }); await renderDocs(); const m = $('#dMsg'); m.className = 'msg okt'; m.textContent = `${rs.length} documento(s) enviado(s).`; }
    catch (err) { e.target.disabled = false; $('#dMsg').className = 'msg err'; $('#dMsg').textContent = erroFb(err); }
  });
  try {
    const q = await getDocs(query(collection(db, 'documentos'), where('mes', '==', mesR)));
    docsMes = q.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) { $('#dOut').innerHTML = `<p class="msg err">${esc(erroFb(err))}</p>`; return; }
  const pessoas = [...new Map([...funcs().map(u => [u.id, u.nome]), ...docsMes.map(d => [d.uid, d.nome])]).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const env = docsMes.filter(d => !ehRasc(d)), ass = env.filter(d => d.assinFunc).length, rasc = docsMes.length - env.length;
  $('#dOut').innerHTML = (docsMes.length ? `<p class="mut" style="margin:0 0 10px">${rasc} rascunho(s) · ${env.length} enviado(s) · ${ass} assinado(s).</p>` : '') + `<div class="list">${pessoas.map(([uid, nome]) => {
    const ds = docsMes.filter(d => d.uid === uid);
    return `<div class="card"><h3 style="margin-bottom:6px">📁 ${esc(nome)}</h3>${['espelho', 'holerite'].map(tp => { const d = ds.find(x => x.tipo === tp);
      return `<div class="mk"><span>${TIPO_DOC[tp]}</span><span class="fact" style="margin:0;align-items:center">${d ? statusDoc(d) + `<button class="btn g sm" data-rdoc="${esc(d.id)}">Abrir</button>` : '<span class="pill p-off">Não gerado</span>'}</span></div>`; }).join('')}</div>`;
  }).join('') || '<div class="card mut">Nenhum funcionário.</div>'}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-rdoc]'); if (b) abreDocRH(docsMes.find(d => d.id === b.dataset.rdoc), b); });
async function geraDocs(soEstes) {
  const m = $('#dMsg') || $('#pgMsg'); const b = $('#dGera') || $('#pGera'); if (b) b.disabled = true;
  try {
    m.className = 'msg'; m.textContent = 'Carregando os pontos do mês…';
    await carregaMes();
    if (!Array.isArray(soEstes)) soEstes = null;
    if (soEstes) docsMes = (await getDocs(query(collection(db, 'documentos'), where('mes', '==', mesR)))).docs.map(d => ({ id: d.id, ...d.data() }));
    const lista = soEstes || funcs().filter(u => u.ativo !== false || (regsMes[u.id] && Object.keys(regsMes[u.id]).length));
    // documentos já enviados não são substituídos: para mudar, estorne primeiro
    const assinados = docsMes.filter(d => !ehRasc(d) && lista.some(u => u.id === d.uid));
    const refazer = false;
    let n = 0, semSalario = [];
    for (const u of lista) {
      const tipos = { espelho: espelhoHTML(u) };
      if (!semSal(u)) tipos.holerite = holeriteVia(u, '%%VIA%%'); else semSalario.push(u.nome.split(' ')[0]);
      for (const [tipo, html] of Object.entries(tipos)) {
        const id = `${u.id}_${mesR}_${tipo}`;
        if (!refazer && assinados.some(d => d.id === id)) continue;
        m.textContent = `Gerando ${TIPO_DOC[tipo].toLowerCase()} de ${u.nome.split(' ')[0]}…`;
        await setDoc(doc(db, 'documentos', id), { uid: u.id, nome: u.nome, mes: mesR, tipo, html, criado: serverTimestamp(), por: perfil.id, status: 'rascunho', enviado: false, assinFunc: null, assinFuncEm: null, assinFuncDevice: null, assinRH: null, assinRHEm: null, assinRHNome: null });
        n++;
      }
    }
    if (soEstes) { pastaDocs(soEstes[0]); const mm = $('#pgMsg'); if (mm) { mm.className = 'msg okt'; mm.textContent = `${n} rascunho(s) de ${nomeMes(mesR)} gerado(s). Abra, confira e toque em Enviar.` + (assinados.length ? ` (${assinados.length} já enviado(s) não foram mexidos.)` : '') + (semSalario.length ? ' Sem holerite: falta cadastrar o salário.' : ''); } const bb = $('#pGera'); if (bb) bb.disabled = false; return; }
    await renderDocs();
    const m2 = $('#dMsg'); m2.className = 'msg okt'; m2.textContent = `${n} rascunho(s) gerado(s). Abra cada um, confira e toque em Enviar.` + (assinados.length ? ` ${assinados.length} já enviado(s) não foram mexidos (estorne os não assinados se precisar refazer).` : '') + (semSalario.length ? ` Sem holerite (falta salário): ${semSalario.join(', ')}.` : '');
  } catch (err) { if (b) b.disabled = false; m.className = 'msg err'; m.textContent = erroFb(err); }
}

// ----- espelho de ponto para assinatura -----
function espelhoHTML(u) {
  const { dias, t } = calcMes(u, mesR, regsMes[u.id] || {}, geral);
  const fol = (u.folgas || []).map(i => DSEM[i]).join(', ') || 'nenhuma';
  const sit = r => r.falta ? 'FALTA' : r.abono ? 'Abonado' + (r.abono.motivo ? ' – ' + esc(r.abono.motivo) : '') : r.feriado && !r.trab ? 'Feriado' : r.folga && !r.trab ? 'Folga' : r.status === 'Incompleto' ? 'Sem saída' : r.status === 'Trabalhou no feriado' ? 'Feriado trabalhado' : r.status === 'Trabalhou na folga' ? 'Folga trabalhada' : '';
  const linhas = dias.map(r => `<tr class="${r.falta ? 'f' : ''} ${r.folga || r.feriado ? 'fo' : ''}"><td>${dBr(r.dia)}</td>${TIPOS.map(tp => `<td>${r.futuro ? '' : hm(r.M?.[tp])}${r.M?.[tp] && r.ajuste ? '' : ''}</td>`).join('')}<td>${r.trab ? hmin(r.trab) : ''}</td><td>${r.atraso ? hmin(r.atraso) : ''}</td><td>${r.saiuAntes ? hmin(r.saiuAntes) : ''}</td><td>${r.extra ? hmin(r.extra) : ''}</td><td>${r.extra100 ? hmin(r.extra100) : ''}</td><td class="s">${r.futuro ? '' : sit(r)}${r.ajuste ? ' *' : ''}</td></tr>`).join('');
  const temAjuste = dias.some(r => r.ajuste);
  return `<section class="esp">
  <header><img src="${new URL('logo.webp', import.meta.url).href}" alt=""><div><h1>Espelho de Ponto</h1><p><b>${esc(EMPRESA.razao)}</b> · CNPJ ${esc(EMPRESA.cnpj)}<br>${esc(ENDERECO)}</p></div><div class="per">${esc(nomeMes(mesR).replace(/^./, c => c.toUpperCase()))}</div></header>
  <table class="id"><tr><td><b>Funcionário:</b> ${esc(u.nome)}</td><td>${u.funcao ? '<b>Função:</b> ' + esc(u.funcao) : ''}</td></tr>
  <tr><td><b>Horário:</b> ${esc(u.entrada)} às ${esc(u.saida)} · janta ${esc(u.intervalo)} min</td><td><b>Folga:</b> ${esc(fol)}</td></tr>
  ${u.cpf || u.admissao ? `<tr><td>${u.cpf ? '<b>CPF:</b> ' + esc(u.cpf) : ''}</td><td>${u.admissao ? '<b>Admissão:</b> ' + esc(dbr(u.admissao)) : ''}</td></tr>` : ''}
  <tr><td><b>Carga horária mensal:</b> ${hmin(cargaMin(geral))}</td><td><b>Horas trabalhadas no mês:</b> ${hmin(t.trab)}</td></tr></table>
  <table class="tesp"><thead><tr><th>Dia</th><th>Entrada</th><th>Saída janta</th><th>Volta janta</th><th>Saída</th><th>Trabalhado</th><th>Atraso</th><th>Saiu antes</th><th>Extra 50%</th><th>Extra 100%</th><th>Situação</th></tr></thead>
  <tbody>${linhas}</tbody>
  <tfoot><tr><td colspan="5">Totais do mês</td><td>${hmin(t.trab)}</td><td>${hmin(t.atraso)}</td><td>${hmin(t.saiuAntes)}</td><td>${hmin(t.extra)}</td><td>${hmin(t.extra100)}</td><td>${t.faltas} falta${t.faltas === 1 ? '' : 's'} · ${t.trabalhados} dias trab.</td></tr></tfoot></table>
  ${temAjuste ? '<p class="obs">* Horário lançado ou corrigido pelo RH.</p>' : ''}
  <p class="decl">Declaro que os horários registrados acima conferem com a minha jornada de trabalho no período de ${esc(nomeMes(mesR))}.</p>
  <div class="ass"><div><i class="sig" data-k="func"></i><span></span>${esc(u.nome)}<br><small>Funcionário</small></div><div><i class="sig" data-k="rh"></i><span></span>${esc(perfil.nome)}<br><small>RH / Empregador</small></div></div>
  <p class="data">Ribeirão Preto, ______ de ____________________ de ________</p>
  </section>`;
}
// ----- holerite (recibo de pagamento) em 2 vias -----
function holeriteVia(u, nomeVia) {
  const { t } = calcMes(u, mesR, regsMes[u.id] || {}, geral);
  const sal = Number(u.salario) || 0;
  const pg = quintoDiaUtil(mesR, geral);
  const rs = v => v ? n2(v) : '';
  const linhas = [
    ['Salário base', '30 dias', sal, 0],
    t.extra ? ['Horas extras 50%', hmin(t.extra), t.vExtra50, 0] : null,
    t.extra100 ? ['Horas extras 100% (feriado/folga)', hmin(t.extra100), t.vExtra100, 0] : null,
    t.atraso ? ['Atrasos', hmin(t.atraso), 0, t.vAtraso] : null,
    t.saiuAntes ? ['Saídas antes do horário', hmin(t.saiuAntes), 0, t.vSaiuAntes] : null,
    t.faltas ? ['Faltas', `${t.faltas} dia${t.faltas === 1 ? '' : 's'}`, 0, t.vFaltas] : null,
    ...t.lanc.map(x => { const [nome, s] = LANC_TIPOS[x.k]; return [esc(nome + (x.d ? ' – ' + x.d : '')), '', s > 0 ? Number(x.v) : 0, s < 0 ? Number(x.v) : 0]; }),
    t.enc ? ['INSS', (t.enc.aliqInss * 100).toFixed(2).replace('.', ',') + '%', 0, t.enc.inss] : null,
    t.enc && t.enc.irrf ? ['IRRF (imposto de renda)', '', 0, t.enc.irrf] : null
  ].filter(Boolean);
  const venc = linhas.reduce((a, l) => a + l[2], 0), desc = linhas.reduce((a, l) => a + l[3], 0);
  return `<div class="hol">
    <div class="hh"><img src="${new URL('logo.webp', import.meta.url).href}" alt=""><div><b>${esc(EMPRESA.razao)}</b><small>Espetaria do Chef · ${esc(ENDERECO)}<br>CNPJ: ${esc(EMPRESA.cnpj)}</small></div>
    <div class="hr"><b>Recibo de pagamento de salário</b><small>Referência: ${esc(nomeMes(mesR))}</small><span class="via">${nomeVia}</span></div></div>
    <table class="hid"><tr><td><small>Funcionário</small>${esc(u.nome)}</td><td><small>Função</small>${esc(u.funcao || '—')}</td><td><small>Horário</small>${esc(u.entrada)} às ${esc(u.saida)}</td></tr>${u.cpf || u.admissao ? `<tr><td><small>CPF</small>${esc(u.cpf || '—')}</td><td><small>Admissão</small>${u.admissao ? esc(dbr(u.admissao)) : '—'}</td><td><small>Carga horária mensal</small>${hmin(cargaMin(geral))}</td></tr>` : ''}</table>
    <table class="hit"><thead><tr><th>Descrição</th><th>Referência</th><th>Vencimentos (R$)</th><th>Descontos (R$)</th></tr></thead>
    <tbody>${linhas.map(l => `<tr><td>${l[0]}</td><td class="c">${l[1]}</td><td class="n">${rs(l[2])}</td><td class="n">${rs(l[3])}</td></tr>`).join('')}${'<tr><td>&nbsp;</td><td></td><td></td><td></td></tr>'.repeat(Math.max(0, 6 - linhas.length))}</tbody>
    <tfoot><tr><td colspan="2">Totais</td><td class="n">${n2(venc)}</td><td class="n">${n2(desc)}</td></tr>
    <tr class="liq"><td colspan="3">Valor líquido a receber</td><td class="n">R$ ${n2(venc - desc)}</td></tr></tfoot></table>
    <p class="hobs">Salário base ${n2(sal)} · valor da hora ${n2(t.valorHora)} (salário ÷ ${hmin(cargaMin(geral))}) · pagamento até ${pad(pg.getDate())}/${pad(pg.getMonth() + 1)}/${pg.getFullYear()} (5º dia útil).${t.enc ? ` Base INSS ${n2(t.enc.baseInss)} · Base IRRF ${n2(t.enc.baseIr)}${Number(u.dependentes) ? ` (${u.dependentes} dependente${u.dependentes > 1 ? 's' : ''})` : ''} · <b>FGTS do mês (8%, depositado pela empresa): ${n2(t.enc.fgts)}</b>. Tabelas INSS/IRRF de ${t.enc.tb.ano}${t.enc.tb.exato ? '' : ' (atualizar para ' + mesR.slice(0, 4) + ')'}.` : ' Sem INSS/IRRF calculado.'}</p>
    <p class="hdecl">Declaro ter recebido a importância líquida discriminada neste recibo.</p>
    <div class="hass"><div><i class="sig" data-k="data"></i><span></span>Data: ____/____/________</div><div><i class="sig" data-k="func"></i><span></span>${esc(u.nome)}<br><small>Assinatura do funcionário</small></div></div>
  </div>`;
}
const CORTE = '<div class="corte">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div>';
const holeriteHTML = u => `<section class="holpag">${holeriteVia(u, 'Via do empregador')}${CORTE}${holeriteVia(u, 'Via do funcionário')}</section>`;
function imprimeHolerite(lista) {
  lista = lista.filter(Boolean);
  if (!lista.length) { aviso('Nenhum funcionário para imprimir.'); return; }
  const semSalario = lista.filter(semSal);
  if (semSalario.length === lista.length) { aviso('Cadastre o salário na aba Equipe para gerar o holerite.'); return; }
  if (semSalario.length) aviso('Sem salário cadastrado (não impresso): ' + semSalario.map(u => u.nome.split(' ')[0]).join(', '));
  let box = $('#print'); if (!box) { box = document.createElement('div'); box.id = 'print'; document.body.appendChild(box); }
  box.innerHTML = lista.filter(u => !semSal(u)).map(holeriteHTML).join('');
  document.body.classList.add('imp');
  const fim = () => { document.body.classList.remove('imp'); removeEventListener('afterprint', fim); };
  addEventListener('afterprint', fim);
  setTimeout(() => { window.print(); setTimeout(fim, 1500); }, 300);
}
function imprimeEspelho(lista) {
  if (!lista.length) { aviso('Nenhum funcionário para imprimir neste mês.'); return; }
  let box = $('#print'); if (!box) { box = document.createElement('div'); box.id = 'print'; document.body.appendChild(box); }
  box.innerHTML = lista.map(espelhoHTML).join('');
  document.body.classList.add('imp');
  const fim = () => { document.body.classList.remove('imp'); removeEventListener('afterprint', fim); };
  addEventListener('afterprint', fim);
  setTimeout(() => { window.print(); setTimeout(fim, 1500); }, 300);
}
function calcTodos() { return funcs().map(u => ({ u, ...calcMes(u, mesR, regsMes[u.id] || {}, geral) })).filter(x => x.u.ativo !== false || x.t.trabalhados > 0); }
function desenhaMes() {
  const head = `<div class="printhead"><h2>Espetaria do Chef – Cartão de ponto</h2><p>${esc(nomeMes(mesR))}</p></div><p class="periodo">${periodoTxt()}</p>`;
  if (!selU) {
    const all = calcTodos();
    const tot = all.reduce((a, x) => (a.e += semSal(x.u) ? 0 : x.t.vExtra + x.t.vLancProv, a.d += semSal(x.u) ? 0 : x.t.vDesc + x.t.vFaltas + x.t.vLancDesc + x.t.vInss + x.t.vIrrf, a), { e: 0, d: 0 });
    $('#rOut').innerHTML = head + `<div class="kpis"><div class="kpi"><div class="big num">${brl(tot.e)}</div><span>em extras e bônus</span></div><div class="kpi"><div class="big num">${brl(tot.d)}</div><span>em descontos</span></div></div>
    <div class="scroll"><table><thead><tr><th>Funcionário</th><th class="r">Dias</th><th class="r">Faltas</th><th class="r">Atraso</th><th class="r">Extra 50%</th><th class="r">Extra 100%</th><th class="r">Saiu antes</th><th class="r">+ Extras</th><th class="r">− Descontos</th><th class="r">Total</th><th>Pendências</th></tr></thead>
    <tbody>${all.map(({ u, t }) => `<tr class="click" data-u="${esc(u.id)}"><td>${esc(u.nome)}</td><td class="r">${t.trabalhados}</td><td class="r">${t.faltas}</td><td class="r num">${hmin(t.atraso)}</td><td class="r num">${hmin(t.extra)}</td><td class="r num">${hmin(t.extra100)}</td><td class="r num">${hmin(t.saiuAntes)}</td><td class="r num">${vbrl(u, t.vExtra + t.vLancProv)}</td><td class="r num">${vbrl(u, t.vDesc + t.vFaltas + t.vLancDesc + t.vInss + t.vIrrf)}</td><td class="r num"><b>${vbrl(u, t.saldo)}</b></td><td>${t.incompletos ? `<span class="pill p-bad">${t.incompletos} sem saída</span>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Toque num funcionário para ver o cartão dia a dia. Atraso e saída antes do horário são descontados; hora extra é o tempo depois do horário de saída. Valor da hora = salário ÷ ${hmin(cargaMin(geral))} (carga horária mensal). Hora extra com 50% a mais; em feriado ou folga trabalhada, 100% a mais. Falta desconta 1/30 do salário. Tolerância de ${geral.tol} min por dia. Sem adicional noturno. "—" = salário não cadastrado (aba Equipe).</p>`;
    return;
  }
  const u = equipe.find(x => x.id === selU); if (!u) return;
  const { dias, t } = calcMes(u, mesR, regsMes[u.id] || {}, geral);
  $('#rOut').innerHTML = head + `<h3 style="margin-bottom:10px">${esc(u.nome)} <span class="mut" style="font:16px Archivo">· ${esc(u.entrada)}–${esc(u.saida)}</span></h3>
  <p class="mut" style="margin:-4px 0 12px">${semSal(u) ? 'Salário não cadastrado: cadastre na aba Equipe para ver os valores.' : `Salário ${brl(+u.salario)} · valor da hora ${brl(t.valorHora)}`}</p>
  <div class="kpis"><div class="kpi"><div class="big">${t.trabalhados}</div><span>dias trabalhados</span></div>
  <div class="kpi"><div class="big">${t.faltas}</div><span>faltas · −${vbrl(u, t.vFaltas)}</span></div>
  <div class="kpi"><div class="big num">${hmin(t.atraso)}</div><span>atraso · −${vbrl(u, t.vAtraso)}</span></div>
  <div class="kpi"><div class="big num">${hmin(t.extra)}</div><span>extra 50% · +${vbrl(u, t.vExtra50)}</span></div>
  <div class="kpi"><div class="big num">${hmin(t.extra100)}</div><span>extra 100% · +${vbrl(u, t.vExtra100)}</span></div>
  <div class="kpi"><div class="big num">${hmin(t.saiuAntes)}</div><span>saiu antes · −${vbrl(u, t.vSaiuAntes)}</span></div>
  <div class="kpi"><div class="big num">${vbrl(u, t.saldo)}</div><span>total do mês</span></div></div>
  ${tabelaDias(dias, true)}<p class="note">Toque num dia para corrigir os horários ou abonar (atestado, folga combinada, feriado).</p>`;
}
$('#rMes').addEventListener('click', e => {
  const tu = e.target.closest('tr[data-u]'); if (tu) { selU = tu.dataset.u; $('#rU').value = selU; desenhaMes(); return; }
  const td = e.target.closest('tr[data-dia]'); if (td && selU) abreAjuste(selU, td.dataset.dia);
});
function baixarCsv() {
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  let linhas;
  if (!selU) {
    const n = v => v.toFixed(2).replace('.', ',');
    linhas = [['Funcionário', 'Salário', 'Dias trabalhados', 'Faltas', 'Atraso', 'Extra 50%', 'Extra 100%', 'Saiu antes', 'Valor extra 50%', 'Valor extra 100%', 'Desconto atraso', 'Desconto saída antes', 'Desconto faltas', 'Total', 'Dias sem saída']];
    for (const { u, t } of calcTodos()) linhas.push([u.nome, n(t.salario), t.trabalhados, t.faltas, hmin(t.atraso), hmin(t.extra), hmin(t.extra100), hmin(t.saiuAntes), n(t.vExtra50), n(t.vExtra100), n(t.vAtraso), n(t.vSaiuAntes), n(t.vFaltas), n(t.saldo), t.incompletos]);
  } else {
    const u = equipe.find(x => x.id === selU);
    const { dias } = calcMes(u, mesR, regsMes[u.id] || {}, geral);
    linhas = [['Dia', 'Entrada', 'Saída janta', 'Volta janta', 'Saída', 'Trabalhado', 'Atraso', 'Extra 50%', 'Extra 100%', 'Saiu antes', 'Situação']];
    for (const r of dias.filter(r => !r.futuro && !r.antes)) linhas.push([r.dia.split('-').reverse().join('/'), ...TIPOS.map(t => hm(r.M[t])), hmin(r.trab || 0), hmin(r.atraso || 0), hmin(r.extra || 0), hmin(r.extra100 || 0), hmin(r.saiuAntes || 0), r.status]);
  }
  const csv = '﻿' + linhas.map(l => l.map(q).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `ponto_${mesR}${selU ? '_' + (equipe.find(x => x.id === selU)?.nome || '').replace(/\s+/g, '_') : ''}.csv`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ----- ajuste de um dia (RH) -----
let aj = null;
function abreAjuste(uid, dia) {
  const u = equipe.find(x => x.id === uid); const reg = regsMes[uid]?.[dia];
  aj = { u, dia, reg };
  const v = t => hm(reg?.marcas?.[t]?.ts?.toDate?.());
  $('#sheet').innerHTML = `<h3>${esc(u.nome)}</h3><p class="mut">${dBr(dia)} · horário ${esc(u.entrada)}–${esc(u.saida)}</p>
  <form id="fAj"><div class="grid2">${TIPOS.map(t => `<div><label for="aj_${t}">${NOMES[t]}</label><input type="time" id="aj_${t}" value="${v(t)}"></div>`).join('')}</div>
  <p class="note">Mude qualquer horário, preencha o que faltou ou apague (deixe vazio). Horários depois da meia-noite contam no dia seguinte automaticamente.</p>
  <label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="ajFer" ${feriadoDe(geral, dia) ? 'checked' : ''}> Foi feriado (paga 100% e não conta falta) – vale para todos</label>
  <label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="ajAb" ${reg?.abono ? 'checked' : ''}> Abonar este dia (não conta falta nem desconto)</label>
  <label for="ajMot">Motivo</label><input id="ajMot" placeholder="Atestado, feriado, folga combinada…" value="${esc(reg?.abono?.motivo || '')}">
  <div class="msg err" id="ajMsg"></div>
  <div class="fact"><button class="btn">Salvar</button><button type="button" class="btn g" id="ajX">Cancelar</button>${reg ? '<button type="button" class="btn g" id="ajZera" style="color:var(--bad)">Zerar o dia</button>' : ''}</div></form>`;
  $('#modal').classList.remove('hide');
}
function abreEditar(uid) {
  const u = equipe.find(x => x.id === uid); aj = null;
  $('#sheet').innerHTML = `<h3>Editar horários · ${esc(u.nome)}</h3>
  <p class="mut">Escolha o dia. Depois você pode mudar, incluir ou apagar qualquer horário.</p>
  <form id="fEdDia"><label for="edD">Dia do turno</label><input type="date" id="edD" required value="${dstr(new Date())}" max="${dstr(new Date())}">
  <div class="msg err" id="edMsg"></div>
  <div class="fact"><button class="btn">Abrir horários do dia</button><button type="button" class="btn g" id="ajX">Cancelar</button></div></form>`;
  $('#sheet').dataset.uid = uid;
  $('#modal').classList.remove('hide');
}
async function editarDia(uid, dia) {
  const s = await getDoc(doc(db, 'dias', uid + '_' + dia));
  (regsMes[uid] ??= {});
  if (s.exists()) regsMes[uid][dia] = { ...s.data(), _id: s.id }; else delete regsMes[uid][dia];
  abreAjuste(uid, dia);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-edit]'); if (b) abreEditar(b.dataset.edit); });
function abreAtestado(uid) {
  const u = equipe.find(x => x.id === uid); aj = null;
  $('#sheet').innerHTML = `<h3>Abonar dias · ${esc(u.nome)}</h3>
  <p class="mut">Para atestado médico, folga combinada ou outro motivo. Os dias abonados não contam falta, atraso nem desconto.</p>
  <form id="fAtest"><div class="grid2"><div><label for="atD">A partir do dia</label><input type="date" id="atD" required value="${dstr(new Date())}"></div>
  <div><label for="atN">Quantos dias</label><input type="number" id="atN" min="1" max="60" value="1" required></div></div>
  <label for="atM">Motivo</label><input id="atM" value="Atestado médico" required>
  <div class="msg err" id="atMsg"></div>
  <div class="fact"><button class="btn">Abonar</button><button type="button" class="btn g" id="ajX">Cancelar</button></div></form>`;
  $('#sheet').dataset.uid = uid;
  $('#modal').classList.remove('hide');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-atest]'); if (b) abreAtestado(b.dataset.atest); });
const fechaModal = () => { $('#sheet').classList.remove('grande'); $('#modal').classList.add('hide'); aj = null; };
$('#modal').addEventListener('click', async e => {
  if (e.target.id === 'modal' || e.target.id === 'ajX') return fechaModal();
  if (e.target.id === 'ajZera' && aj) {
    if (!confirm(`Apagar todas as marcações de ${aj.u.nome.split(' ')[0]} em ${dBr(aj.dia)}?`)) return;
    try { await deleteDoc(doc(db, 'dias', aj.u.id + '_' + aj.dia)); if (regsMes[aj.u.id]) delete regsMes[aj.u.id][aj.dia]; fechaModal(); if (tabR === 'mes') desenhaMes(); else if (tabR === 'plan') desenhaPlan(); aviso('Dia zerado.'); }
    catch (err) { $('#ajMsg').textContent = erroFb(err); }
  }
});
$('#rHoje').addEventListener('click', async e => {
  if (e.target.dataset.psok) { const pid = e.target.dataset.psok; abreNovaSenha(e.target.dataset.psu); $('#sheet').dataset.ped = pid; return; }
  if (e.target.dataset.psx) { e.target.disabled = true; try { await updateDoc(doc(db, 'senhaPedidos', e.target.dataset.psx), { status: 'descartado' }); } catch (err) { aviso(erroFb(err)); } return; }
  const pa = e.target.dataset.papr, pr = e.target.dataset.prec;
  if (pa || pr) {
    const p = pedidos.find(x => x.id === (pa || pr)); if (!p) return;
    e.target.disabled = true;
    try {
      if (pa) {
        const u = equipe.find(x => x.id === p.uid) || {};
        const base = pD(p.dia);
        let min = tmin(p.hora); if (p.tipo !== 'entrada' && min < tmin(u.entrada || '17:00') - 120) min += 1440; // depois da meia-noite
        const ts = Timestamp.fromDate(new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, min));
        await setDoc(doc(db, 'dias', p.uid + '_' + p.dia), { uid: p.uid, dia: p.dia, mes: p.dia.slice(0, 7), marcas: { [p.tipo]: { ts, ajuste: true, por: perfil.id, pedido: p.id } } }, { merge: true });
      }
      await updateDoc(doc(db, 'pedidos', p.id), { status: pa ? 'aprovado' : 'recusado', por: perfil.id, respondido: Date.now() });
      aviso(pa ? `Horário de ${p.nome.split(' ')[0]} lançado no cartão.` : 'Pedido recusado.');
    } catch (err) { e.target.disabled = false; aviso(erroFb(err)); }
    return;
  }
  if (e.target.id === 'bFerHoje') {
    const hoje = dstr(new Date()); e.target.disabled = true;
    try { await marcaFeriado(hoje, !feriadoDe(geral, hoje)); renderHoje(); } catch (err) { e.target.disabled = false; aviso(erroFb(err)); }
    return;
  }
  const b = e.target.closest('[data-corr]'); if (!b) return;
  const reg = hojeRegs.find(r => r.uid === b.dataset.corr && r.dia === b.dataset.dia);
  (regsMes[b.dataset.corr] ??= {})[b.dataset.dia] = reg; if (!reg) delete regsMes[b.dataset.corr][b.dataset.dia];
  abreAjuste(b.dataset.corr, b.dataset.dia);
});
$('#sheet').addEventListener('submit', async e => {
  if (e.target.id === 'fNsen') {
    e.preventDefault();
    const uid = $('#sheet').dataset.uid, prov = $('#nsP').value.trim(), m = $('#nsMsg');
    if (prov.length < 6) { m.textContent = 'A senha provisória precisa ter pelo menos 6 caracteres.'; return; }
    const old = equipe.find(x => x.id === uid);
    const b = e.target.querySelector('.btn'); b.disabled = true;
    try {
      await novaSenha(uid, prov, t => { m.className = 'msg'; m.textContent = t; });
      const pid = $('#sheet').dataset.ped; if (pid) { $('#sheet').dataset.ped = ''; updateDoc(doc(db, 'senhaPedidos', pid), { status: 'feito', por: perfil.id }).catch(() => { }); }
      const msg = `Olá, ${old.nome.split(' ')[0]}! Sua senha do app de ponto da Espetaria do Chef foi trocada.\n\nAbra: ${old.papel === 'rh' ? LINK_FUNC + '/rh' : LINK_FUNC}\nUsuário: ${old.usuario}\nSenha provisória: ${prov}\n\nAo entrar, crie a sua senha nova.`;
      $('#sheet').innerHTML = `<h3>Pronto!</h3><p class="mut">${esc(old.nome)} já pode entrar com:</p>
      <p style="font-size:18px">Usuário: <b>${esc(old.usuario)}</b><br>Senha provisória: <b class="num">${esc(prov)}</b></p>
      <div class="fact"><a class="btn" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="${wa(msg)}">Enviar pelo WhatsApp</a><button type="button" class="btn g" id="ajX">Fechar</button></div>`;
    } catch (err) { b.disabled = false; m.className = 'msg err'; m.textContent = erroFb(err) + ' (' + (err.code || '') + ')'; }
    return;
  }
  if (e.target.id === 'fEdDia') {
    e.preventDefault(); const dia = $('#edD').value; if (!dia) return;
    try { await editarDia($('#sheet').dataset.uid, dia); } catch (err) { $('#edMsg').textContent = erroFb(err); }
    return;
  }
  if (e.target.id === 'fAtest') {
    e.preventDefault();
    const uid = $('#sheet').dataset.uid, ini = $('#atD').value, n = Math.min(60, Math.max(1, +$('#atN').value || 1)), mot = $('#atM').value.trim() || 'Abonado';
    if (!ini) return;
    const b = e.target.querySelector('.btn'); b.disabled = true;
    try {
      for (let i = 0; i < n; i++) {
        const dia = dstr(addD(pD(ini), i));
        await setDoc(doc(db, 'dias', uid + '_' + dia), { uid, dia, mes: dia.slice(0, 7), abono: { motivo: mot, por: perfil.id } }, { merge: true });
        if (regsMes[uid]?.[dia]) regsMes[uid][dia].abono = { motivo: mot };
      }
      fechaModal(); aviso(`${n} dia${n > 1 ? 's' : ''} abonado${n > 1 ? 's' : ''}: ${mot}.`);
      if (tabR === 'mes') renderMes(); else if (tabR === 'plan') renderPlan();
    } catch (err) { b.disabled = false; $('#atMsg').textContent = erroFb(err); }
    return;
  }
  if (e.target.id !== 'fAj') return; e.preventDefault();
  const { u, dia, reg } = aj; const base = pD(dia);
  const refMin = tmin($('#aj_entrada').value || u.entrada);
  const marcas = {};
  for (const t of TIPOS) {
    const val = $('#aj_' + t).value; if (!val) continue;
    const old = reg?.marcas?.[t];
    const oldD = old?.ts?.toDate?.();
    if (old && hm(oldD) === val) { marcas[t] = old; continue; }
    let min = tmin(val); if (t !== 'entrada' && min < refMin - 120) min += 1440; // depois da meia-noite
    marcas[t] = { ts: Timestamp.fromDate(new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, min)), ajuste: true, por: perfil.id };
  }
  const body = { uid: u.id, dia, mes: dia.slice(0, 7), marcas, ultima: TIPOS.filter(t => marcas[t]).pop() || null };
  if ($('#ajAb').checked) body.abono = { motivo: $('#ajMot').value.trim() || 'Abonado', por: perfil.id };
  try {
    const ferAgora = $('#ajFer').checked;
    if (ferAgora !== !!feriadoDe(geral, dia)) await marcaFeriado(dia, ferAgora);
    await setDoc(doc(db, 'dias', u.id + '_' + dia), body); (regsMes[u.id] ??= {})[dia] = body; fechaModal(); aviso(`Horários de ${u.nome.split(' ')[0]} em ${dBr(dia)} salvos.`); if (tabR === 'mes') desenhaMes(); else if (tabR === 'plan') desenhaPlan(); }
  catch (err) { $('#ajMsg').textContent = erroFb(err); }
});

// ----- equipe -----
let editId = null, ultimoCad = null;
const LINK_FUNC = 'https://espetodochefrp.github.io';
const msgAcesso = c => c.papel === 'rh' ? `Olá, ${c.nome.split(' ')[0]}! Você agora tem acesso ao painel do RH do ponto da Espetaria do Chef.\n\n1️⃣ Abra: ${LINK_FUNC}/rh\n2️⃣ Usuário: ${c.usuario}\n3️⃣ Senha provisória: ${c.senha}\n\nNo primeiro acesso você cria a sua senha. Depois instale o painel na tela inicial do celular.` : `Olá, ${c.nome.split(' ')[0]}! Este é o app de ponto da Espetaria do Chef.\n\n1️⃣ Abra no seu celular: ${LINK_FUNC}\n2️⃣ Usuário: ${c.usuario}\n3️⃣ Senha provisória: ${c.senha}\n\nNo primeiro acesso você cria a sua senha. Depois instale o app: no Android toque em "Instalar"; no iPhone toque em Compartilhar ⬆ e "Adicionar à Tela de Início".\n\nO ponto só funciona dentro da espetaria, no seu celular.`;
const msgLink = `App de ponto da Espetaria do Chef: ${LINK_FUNC}\nEntre com o usuário e a senha que o RH te passou e instale na tela inicial do celular.`;
const wa = t => 'https://wa.me/?text=' + encodeURIComponent(t);
function cardLink() {
  return `<div class="card" style="margin-bottom:14px"><h3>Link do app dos funcionários</h3>
  <p class="num" style="font-size:18px;margin:8px 0;color:var(--cream)">${LINK_FUNC.replace('https://', '')}</p>
  <div class="fact" style="margin-top:6px"><button type="button" class="btn sm" data-copy="link">Copiar link</button><a class="btn g sm" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="${wa(msgLink)}">Enviar pelo WhatsApp</a></div></div>
  ${ultimoCad ? `<div class="card" style="margin-bottom:14px;border-color:var(--gold)"><h3>Mandar acesso para ${esc(ultimoCad.nome.split(' ')[0])}</h3>
  <p class="mut" style="margin:6px 0">Usuário <b>${esc(ultimoCad.usuario)}</b> · senha provisória <b>${esc(ultimoCad.senha)}</b></p>
  <div class="fact" style="margin-top:6px"><a class="btn sm" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="${wa(msgAcesso(ultimoCad))}">Enviar pelo WhatsApp</a><button type="button" class="btn g sm" data-copy="acesso">Copiar mensagem</button></div></div>` : ''}`;
}
function cardPedidos() {
  const p = equipe.filter(u => u.papel === 'pendente');
  if (!p.length) return '';
  return `<div class="card" style="margin-bottom:14px;border-color:var(--gold)"><h3>Pedidos de acesso ao RH (${p.length})</h3>
  ${p.map(u => `<div class="row" style="margin-top:10px"><div><h3>${esc(u.nome)}</h3><div class="sub">Usuário: ${esc(u.usuario)}</div></div>
  <div class="fact" style="margin:0"><button class="btn sm" data-apr="${esc(u.id)}">Aprovar</button><button class="btn g sm" data-rec="${esc(u.id)}">Recusar</button></div></div>`).join('')}
  <p class="note">Aprove só quem realmente cuida do RH: essa pessoa vai ver e corrigir o ponto de todos.</p></div>`;
}
function renderEquipe() {
  const u = editId ? equipe.find(x => x.id === editId) : null;
  const v = (k, d = '') => esc(u ? (u[k] ?? d) : d);
  const folgas = u ? (u.folgas || []) : [1];
  $('#rEquipe').innerHTML = cardLink() + `<form class="card" id="fEq" style="margin-bottom:18px"><h3>${u ? 'Editar ' + esc(u.nome) : 'Cadastrar funcionário ou RH'}</h3>
  <div class="grid2">
    <div><label for="qNome">Nome completo</label><input id="qNome" required value="${v('nome')}"></div>
    ${u ? `<div><label>Usuário de acesso</label><input value="${v('usuario')}" disabled></div>` : `<div><label for="qUser">Usuário ou e-mail (para entrar)</label><input id="qUser" autocapitalize="none" required placeholder="joao.silva"></div>
    <div><label for="qSenha">Senha provisória (mínimo 6)</label><input id="qSenha" minlength="6" required placeholder="ex.: 123456"></div>`}
    <div><label for="qFun">Função / cargo (sai no holerite)</label><input id="qFun" list="qFunL" maxlength="60" value="${v('funcao')}" placeholder="ex.: Garçonete"><datalist id="qFunL"><option value="Garçom"><option value="Garçonete"><option value="Auxiliar de cozinha"><option value="Cozinheiro(a)"><option value="Churrasqueiro"><option value="Caixa"><option value="Atendente"><option value="Auxiliar de limpeza"><option value="Gerente"></datalist></div>
    <div><label for="qSal">Salário mensal (R$)</label><input id="qSal" type="number" min="0" step="0.01" inputmode="decimal" value="${v('salario', '')}" placeholder="opcional, para calcular valores"></div>
    <div><label for="qE">Horário de entrada</label><input id="qE" type="time" required value="${v('entrada', '17:00')}"></div>
    <div><label for="qS">Horário de saída</label><input id="qS" type="time" required value="${v('saida', '23:30')}"></div>
    <div><label for="qI">Intervalo da janta (minutos)</label><input id="qI" type="number" min="0" max="180" value="${v('intervalo', 60)}"></div>
    <div><label for="qCpf">CPF (opcional, sai no holerite)</label><input id="qCpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" value="${v('cpf')}"></div>
    <div><label for="qDep">Dependentes para o imposto de renda</label><input id="qDep" type="number" min="0" max="20" inputmode="numeric" value="${v('dependentes', 0)}"></div>
    <div><label for="qAdm">Data de admissão (opcional)</label><input id="qAdm" type="date" value="${v('admissao')}"></div>
    <div><label for="qIni">Início no app (não conta falta antes)</label><input id="qIni" type="date" value="${v('inicio', dstr(new Date()))}"></div>
    <div><label for="qPap">Tipo de acesso</label><select id="qPap"><option value="func">Funcionário (bate o ponto)</option><option value="rh" ${u?.papel === 'rh' ? 'selected' : ''}>RH (administra o app e vê todos)</option></select></div>
  </div>
  <label>Dias de folga</label><div class="dias">${DSEM.map((d, i) => `<label><input type="checkbox" name="fg" value="${i}" ${folgas.includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</div>
  <div class="msg err" id="qMsg"></div>
  <div class="fact"><button class="btn">${u ? 'Salvar alterações' : 'Cadastrar'}</button>${u ? '<button type="button" class="btn g" id="qCanc">Cancelar</button>' : ''}</div></form>
  <div class="list">${[...equipe].filter(x => (x.papel === 'func' || x.papel === 'rh') && !x.apagado).sort((a, b) => (a.ativo === false) - (b.ativo === false) || a.nome.localeCompare(b.nome)).map(x => `<div class="row"><div><h3>${esc(x.nome)} ${x.papel === 'rh' ? '<span class="pill p-int">RH</span>' : ''} ${x.ativo === false ? '<span class="pill p-off">desativado</span>' : ''}</h3>
    <div class="sub">${x.funcao ? esc(x.funcao) + ' · ' : ''}Usuário: ${esc(x.usuario)} · ${esc(x.entrada)}–${esc(x.saida)} · folga: ${(x.folgas || []).map(i => DSEM[i]).join(', ') || 'nenhuma'} · celular: ${x.device ? 'vinculado' : 'livre (vincula no próximo login)'}</div></div>
    <div class="fact" style="margin:0"><button class="btn g sm" data-ed="${esc(x.id)}">Editar</button>${x.papel !== 'rh' ? `<button class="btn sm" data-edit="${esc(x.id)}">Editar horários</button><button class="btn g sm" data-atest="${esc(x.id)}">Atestado</button><button class="btn g sm" data-dev="${esc(x.id)}">Liberar novo celular</button>` : ''}${x.id !== perfil.id ? `<button class="btn g sm" data-nsen="${esc(x.id)}">Nova senha</button><button class="btn g sm" data-at="${esc(x.id)}">${x.ativo === false ? 'Reativar' : 'Desativar'}</button><button class="btn g sm" style="color:var(--bad)" data-del="${esc(x.id)}">Apagar</button>` : ''}</div></div>`).join('')}</div>
  <p class="note">Esqueceu a senha? Apague o cadastro e crie de novo com outro nome de usuário (ex.: joao.silva2).</p>`;
}
$('#rEquipe').addEventListener('click', async e => {
  const t = e.target;
  if (t.dataset.del) {
    const x = equipe.find(y => y.id === t.dataset.del);
    if (!confirm(`Apagar ${x.nome}? A pessoa perde o acesso e some da lista. Os pontos já registrados ficam guardados no histórico.`)) return;
    t.disabled = true;
    try { await updateDoc(doc(db, 'users', x.id), { apagado: true, ativo: false, device: null }); aviso(`${x.nome.split(' ')[0]} foi apagado.`); }
    catch (err) { t.disabled = false; aviso(erroFb(err)); }
    return;
  }
  if (t.dataset.apr || t.dataset.rec) {
    t.disabled = true;
    try { await updateDoc(doc(db, 'users', t.dataset.apr || t.dataset.rec), t.dataset.apr ? { papel: 'rh', ativo: true } : { papel: 'recusado', ativo: false }); aviso(t.dataset.apr ? 'Acesso ao RH liberado.' : 'Pedido recusado.'); }
    catch (err) { t.disabled = false; aviso(erroFb(err)); }
    return;
  }
  if (t.dataset.copy) {
    const txt = t.dataset.copy === 'link' ? LINK_FUNC : msgAcesso(ultimoCad);
    try { await navigator.clipboard.writeText(txt); const o = t.textContent; t.textContent = 'Copiado!'; setTimeout(() => t.textContent = o, 1800); }
    catch (err) { aviso('Não deu para copiar. Link: ' + LINK_FUNC); }
    return;
  }
  if (t.id === 'qCanc') { editId = null; renderEquipe(); }
  if (t.dataset.ed) { editId = t.dataset.ed; renderEquipe(); scrollTo({ top: 0, behavior: 'smooth' }); }
  if (t.dataset.dev) { t.disabled = true; try { await updateDoc(doc(db, 'users', t.dataset.dev), { device: null, trocarSenha: false }); aviso(''); } catch (err) { aviso(erroFb(err)); } }
  if (t.dataset.at) { const x = equipe.find(y => y.id === t.dataset.at); t.disabled = true; try { await updateDoc(doc(db, 'users', x.id), { ativo: x.ativo === false }); } catch (err) { aviso(erroFb(err)); } }
});
function abreNovaSenha(uid) {
  const u = equipe.find(x => x.id === uid); aj = null; $('#sheet').dataset.ped = '';
  const comEmail = String(u.usuario || '').includes('@');
  const prov = String(Math.floor(100000 + Math.random() * 900000));
  $('#sheet').innerHTML = `<h3>Nova senha · ${esc(u.nome)}</h3>
  ${comEmail ? `<p class="mut">O usuário desta pessoa é um e-mail (${esc(u.usuario)}). Você pode mandar um e-mail para ela criar a senha nova, ou gerar uma senha provisória.</p>
  <div class="fact"><button type="button" class="btn g" id="nsMail">Mandar e-mail de troca de senha</button></div>` : ''}
  <form id="fNsen"><p class="mut">A pessoa continua com o <b>mesmo usuário (${esc(u.usuario)})</b> e o mesmo histórico de pontos. Ela entra com a senha provisória abaixo e cria a senha dela${u.papel === 'rh' ? '' : '. O celular precisará ser vinculado de novo no próximo acesso'}.</p>
  <label for="nsP">Senha provisória</label><input id="nsP" value="${prov}" minlength="6" required>
  <div class="msg err" id="nsMsg"></div>
  <div class="fact"><button class="btn">Gerar nova senha</button><button type="button" class="btn g" id="ajX">Cancelar</button></div></form>`;
  $('#sheet').dataset.uid = uid;
  $('#modal').classList.remove('hide');
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-nsen]'); if (b) return abreNovaSenha(b.dataset.nsen);
  if (e.target.id === 'nsMail') {
    const u = equipe.find(x => x.id === $('#sheet').dataset.uid);
    try { await sendPasswordResetEmail(auth, u.usuario); $('#nsMsg').className = 'msg okt'; $('#nsMsg').textContent = 'E-mail enviado para ' + u.usuario + '.'; }
    catch (err) { $('#nsMsg').className = 'msg err'; $('#nsMsg').textContent = erroFb(err); }
  }
});
// "nova senha": cria um login interno novo, move o cadastro e os pontos para ele e aponta o mesmo usuário para o login novo
async function novaSenha(uid, prov, passo) {
  const old = equipe.find(x => x.id === uid);
  const chave = chaveUser(old.usuario);
  const novoEmail = `${chave}.r${Date.now().toString(36)}@${DOMINIO}`;
  passo('Criando o novo acesso…');
  const novo = await criaConta(novoEmail, prov);
  const { id, ...dados } = old;
  await setDoc(doc(db, 'users', novo), { ...dados, ativo: true, device: null, trocarSenha: true, migradoDe: uid });
  passo('Copiando o histórico de pontos…');
  const q = await getDocs(query(collection(db, 'dias'), where('uid', '==', uid)));
  for (const d of q.docs) {
    const x = d.data();
    await setDoc(doc(db, 'dias', novo + '_' + x.dia), { ...x, uid: novo });
    await deleteDoc(d.ref);
  }
  const qd = await getDocs(query(collection(db, 'documentos'), where('uid', '==', uid)));
  for (const d of qd.docs) { const x = d.data(); await setDoc(doc(db, 'documentos', d.id.replace(uid, novo)), { ...x, uid: novo }); await deleteDoc(d.ref); }
  await setDoc(doc(db, 'logins', chave), { email: novoEmail, uid: novo });
  await updateDoc(doc(db, 'users', uid), { apagado: true, ativo: false, device: null, migradoPara: novo });
  return novo;
}
async function criaConta(email, senha) {
  const app2 = initializeApp(firebaseConfig, 'cad' + Date.now());
  const a2 = initializeAuth(app2, { persistence: inMemoryPersistence });
  if (EMU) connectAuthEmulator(a2, 'http://127.0.0.1:9099', { disableWarnings: true });
  try { const c = await createUserWithEmailAndPassword(a2, email, senha); return c.user.uid; }
  finally { try { await signOut(a2); } catch (e) { } await deleteApp(app2); }
}
$('#rEquipe').addEventListener('submit', async e => {
  e.preventDefault(); const m = $('#qMsg'); m.textContent = '';
  const b = e.target.querySelector('.btn'); b.disabled = true;
  const dados = {
    nome: $('#qNome').value.trim(), funcao: $('#qFun').value.trim(), salario: +$('#qSal').value || 0, entrada: $('#qE').value, saida: $('#qS').value,
    intervalo: +$('#qI').value || 0, inicio: $('#qIni').value || dstr(new Date()), cpf: fmtCpf($('#qCpf').value), admissao: $('#qAdm').value || '', dependentes: Math.max(0, Math.min(20, parseInt($('#qDep').value) || 0)), papel: $('#qPap').value,
    folgas: [...document.querySelectorAll('input[name=fg]:checked')].map(x => +x.value)
  };
  try {
    if (editId) {
      await updateDoc(doc(db, 'users', editId), dados);
      const n = await atualizaDocsDe({ ...(equipe.find(x => x.id === editId) || {}), ...dados, id: editId });
      if (n) aviso(`Cadastro salvo. ${n} documento(s) ainda não assinado(s) foram atualizados com os dados novos.`);
    }
    else {
      const usuario = $('#qUser').value.trim();
      const senhaProv = $('#qSenha').value;
      const uid = await criaConta(emailDe(usuario), senhaProv);
      ultimoCad = { nome: dados.nome, usuario, senha: senhaProv, papel: dados.papel };
      await setDoc(doc(db, 'users', uid), { ...dados, usuario, ativo: true, device: null, trocarSenha: true });
      aviso(`Cadastro de ${dados.nome.split(' ')[0]} feito! Use o botão "Enviar pelo WhatsApp" para mandar o acesso.`); scrollTo({ top: 0, behavior: 'smooth' });
    }
    editId = null; renderEquipe();
  } catch (err) { m.textContent = erroFb(err); b.disabled = false; }
});

// ----- configurações -----
function renderConfig() {
  const g = geral;
  $('#rConfig').innerHTML = `<form class="card" id="fCfg" style="max-width:640px"><h3>Local da espetaria</h3>
  <p class="mut">${esc(ENDERECO)}</p>
  <p class="mut">Estando <b>dentro da espetaria</b>, toque no botão abaixo para gravar o ponto exato. Só dá para bater o ponto dentro do raio.</p>
  <div class="grid2"><div><label for="gLat">Latitude</label><input id="gLat" inputmode="decimal" value="${g.lat ?? ''}" required></div><div><label for="gLng">Longitude</label><input id="gLng" inputmode="decimal" value="${g.lng ?? ''}" required></div></div>
  <div class="fact"><button type="button" class="btn g" id="gAqui">Usar a localização deste celular</button>${g.lat != null ? `<a class="btn g" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${+g.lat},${+g.lng}">Ver no mapa</a>` : ''}</div>
  <div class="grid2"><div><label for="gRaio">Raio permitido (metros)</label><input id="gRaio" type="number" min="20" max="1000" value="${g.raio}"></div>
  <div><label for="gTol">Tolerância por dia (minutos)</label><input id="gTol" type="number" min="0" max="30" value="${g.tol}"></div>
  <div><label for="gEnc">Calcular INSS e IRRF no holerite</label><select id="gEnc"><option value="1" ${g.encargos !== false ? 'selected' : ''}>Sim (tabelas oficiais)</option><option value="0" ${g.encargos === false ? 'selected' : ''}>Não</option></select></div>
  <div><label for="gCarga">Carga horária mensal (horas:minutos)</label><input id="gCarga" inputmode="numeric" placeholder="160:33" value="${Math.floor(cargaMin(g) / 60)}:${String(cargaMin(g) % 60).padStart(2, '0')}"></div>
</div>
  <p class="note">Raio de 50 m: dentro do salão o GPS às vezes erra 20 a 40 m; se alguém não conseguir bater, peça para ir perto da porta. Tolerância da CLT: até 10 min por dia. Valor da hora = salário ÷ carga horária mensal.</p>
  <div class="msg" id="gMsg"></div><button class="btn full">Salvar configurações</button></form>
  <form class="card" id="fCod" style="max-width:640px;margin-top:16px"><h3>Código do RH</h3>
  <p class="mut">Quem abrir o link do RH sem cadastro precisa deste código para se cadastrar. Passe só para quem cuida do RH.</p>
  <label for="cCod">Código</label><input id="cCod" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" minlength="4" required placeholder="mínimo 4 letras ou números">
  <p class="note">Para cortar o acesso de quem sabe o código antigo, é só trocar.</p>
  <div class="msg" id="cMsg2"></div><button class="btn full">Salvar código</button></form>`;
  getDoc(doc(db, 'config', 'codigoRH')).then(s => { if (s.exists() && $('#cCod') && !$('#cCod').value) $('#cCod').value = s.data().codigo || ''; }).catch(() => { });
}
async function marcaFeriado(dia, sim) {
  const lista = listaFeriados(geral).filter(f => f.d !== dia);
  if (sim) lista.push({ d: dia, n: 'Feriado' });
  lista.sort((a, b) => a.d.localeCompare(b.d));
  await setDoc(doc(db, 'config', 'geral'), { feriados: lista }, { merge: true });
  geral = { ...geral, feriados: lista };
}
$('#rConfig').addEventListener('click', e => {
  if (e.target.id !== 'gAqui') return;
  const m = $('#gMsg'); m.className = 'msg'; m.textContent = 'Buscando localização…';
  navigator.geolocation.getCurrentPosition(p => {
    $('#gLat').value = p.coords.latitude.toFixed(6); $('#gLng').value = p.coords.longitude.toFixed(6);
    m.className = 'msg okt'; m.textContent = `Localização capturada (precisão de ${Math.round(p.coords.accuracy)} m). Toque em Salvar.`;
  }, err => { m.className = 'msg err'; m.textContent = 'Não foi possível pegar a localização. Permita o acesso e ligue o GPS.'; }, { enableHighAccuracy: true, timeout: 20000 });
});
$('#rConfig').addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'fVal') {
    const m3 = $('#vMsg');
    try { const v = { pct: +$('#vPct').value || 0, pctFeriado: +$('#vFer').value || 0 }; await setDoc(doc(db, 'config', 'geral'), v, { merge: true }); geral = { ...geral, ...v }; m3.className = 'msg okt'; m3.textContent = 'Valores salvos.'; }
    catch (err) { m3.className = 'msg err'; m3.textContent = erroFb(err); }
    return;
  }
  if (e.target.id === 'fFer') return;
  if (e.target.id === 'fCod') {
    const m2 = $('#cMsg2'), c = $('#cCod').value.trim();
    if (c.length < 4) { m2.className = 'msg err'; m2.textContent = 'Use pelo menos 4 letras ou números.'; return; }
    try { await setDoc(doc(db, 'config', 'codigoRH'), { codigo: c }); m2.className = 'msg okt'; m2.textContent = 'Código salvo.'; }
    catch (err) { m2.className = 'msg err'; m2.textContent = erroFb(err); }
    return;
  }
  const m = $('#gMsg');
  const lat = parseFloat($('#gLat').value.replace(',', '.')), lng = parseFloat($('#gLng').value.replace(',', '.'));
  if (!isFinite(lat) || !isFinite(lng)) { m.className = 'msg err'; m.textContent = 'Latitude e longitude inválidas.'; return; }
  const cm = String($('#gCarga').value).trim().match(/^(\d{1,3})(?:[:h,.](\d{1,2}))?$/);
  if (!cm || +cm[1] < 1 || +(cm[2] || 0) > 59) { m.className = 'msg err'; m.textContent = 'Carga horária inválida. Use horas:minutos, ex.: 160:33.'; return; }
  const g = { lat, lng, cosLat: Math.cos(lat * Math.PI / 180), raio: +$("#gRaio").value || 50, tol: +$('#gTol').value || 0, carga: +cm[1] * 60 + +(cm[2] || 0), encargos: $('#gEnc').value !== '0' };
  try { await setDoc(doc(db, 'config', 'geral'), g, { merge: true }); geral = { ...GERAL_PADRAO, ...geral, ...g }; temGeral = true; aviso(''); m.className = 'msg okt'; m.textContent = 'Configurações salvas.'; renderConfig(); }
  catch (err) { m.className = 'msg err'; m.textContent = erroFb(err); }
});

// ----- primeiro acesso: criar senha própria -----
$('#lVer2').addEventListener('change', e => { $('#nS1').type = $('#nS2').type = e.target.checked ? 'text' : 'password'; });
$('#fNova').addEventListener('submit', async e => {
  e.preventDefault(); const m = $('#nMsg'); m.className = 'msg err'; m.textContent = '';
  const a = $('#nS1').value, b2 = $('#nS2').value;
  if (a.length < 6) { m.textContent = 'A senha precisa ter pelo menos 6 letras ou números.'; return; }
  if (a !== b2) { m.textContent = 'As duas senhas não estão iguais.'; return; }
  const b = e.target.querySelector('button.btn'); b.disabled = true;
  try {
    await updatePassword(auth.currentUser, a);
    if (perfil.papel === 'rh') { await updateDoc(doc(db, 'users', perfil.id), { trocarSenha: false }); perfil.trocarSenha = false; }
    else if (DEVICE) { await updateDoc(doc(db, 'users', perfil.id), { device: DEVICE }); perfil.device = DEVICE; }
    m.className = 'msg okt'; m.textContent = 'Senha criada! Abrindo o ponto…';
    setTimeout(() => perfil.papel === 'rh' ? iniciaRH() : iniciaFunc(), 800);
  } catch (err) {
    b.disabled = false;
    if (err.code === 'auth/requires-recent-login') { m.textContent = 'Por segurança, entre de novo com a senha provisória.'; setTimeout(() => signOut(auth), 2500); } else m.textContent = erroFb(err);
  }
});
