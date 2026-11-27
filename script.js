'use strict';
/* APGI connect | lógica da interface (JavaScript puro). Os dados vêm de js/dados.js (localStorage). */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const R$ = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dias = n => n == 1 ? '1 dia útil' : `${n} dias úteis`;
const freteTxt = f => Number(f) === 0 ? '<span class="verde">Frete grátis</span>' : `Frete ${R$(f)}`;
const state = { user: null, cats: [], prod: null, ordem: 'custo', homeOk: false, carrinho: null };
const dlg = $('#dlg');

/* ---------- Dados: tudo fica guardado no navegador (veja js/dados.js) ---------- */
const api = (acao, opcoes = {}) => Dados.chamar(acao, opcoes);

let tt;
function aviso(msg, erro = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (erro ? ' erro' : ''); t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 3500);
}
const badge = n => { const b = $('#cartBadge'); b.textContent = n; b.hidden = !n; };
const thumb = p => p.imagem ? `<img class="prod-img" src="${esc(p.imagem)}" alt="" loading="lazy">` : `<div class="ph" aria-hidden="true">${esc(p.nome[0])}</div>`;

/* ---------- Conta ---------- */
function pintaAuth() {
  const u = state.user;
  $('#auth').innerHTML = u
    ? `<span class="ola">Olá, ${esc(u.nome.split(' ')[0])}</span><button class="btn-link" data-acao="sair">Sair</button>`
    : `<button class="btn-sec" data-acao="entrar">Entrar</button>`;
  $('#lnkPedidos').hidden = !u;
  $('#lnkPainel').hidden = !(u && u.tipo === 'loja');
}

function abrirAuth(modo = 'login', msg = '') {
  const titulos = { login: 'Entrar', cadastro: 'Criar conta', esqueci: 'Recuperar senha', redefinir: 'Nova senha' };
  $('#dlgTitulo').textContent = titulos[modo];
  const av = $('#dlgAviso'); av.textContent = msg; av.hidden = !msg;
  $('#abas').hidden = !['login', 'cadastro'].includes(modo);
  $$('#abas button').forEach(b => b.setAttribute('aria-selected', b.dataset.modo === modo));
  ['login', 'cadastro', 'esqueci', 'redefinir'].forEach(m => ($('#f-' + m).hidden = m !== modo));
  $$('#dlg .msg').forEach(m => { m.textContent = ''; m.className = 'msg'; });
  if (!dlg.open) dlg.showModal();
  $('#f-' + modo + ' input:not([type=hidden])').focus();
}
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

function envia(id, fn) {
  const f = $(id);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const b = $('button[type=submit]', f), m = $('.msg', f);
    b.disabled = true; m.textContent = ''; m.className = 'msg';
    try { await fn(f, m); } catch (err) { m.textContent = err.message; m.className = 'msg erro'; } finally { b.disabled = false; }
  });
}

async function aposEntrar(usuario, texto) {
  state.user = usuario; pintaAuth();
  badge((await api('sessao')).carrinho);
  dlg.close(); aviso(texto); rota();
}
envia('#f-login', async f => aposEntrar((await api('login', { data: Object.fromEntries(new FormData(f)) })).usuario, 'Você entrou na sua conta.'));
envia('#f-cadastro', async f => {
  const d = Object.fromEntries(new FormData(f)); d.tipo = d.loja ? 'loja' : 'cliente';
  await aposEntrar((await api('cadastro', { data: d })).usuario, 'Conta criada. Bem-vindo!');
});
envia('#f-esqueci', async (f, m) => {
  const r = await api('esqueci', { data: Object.fromEntries(new FormData(f)) });
  m.className = 'msg ok'; m.textContent = r.msg;
  if (r.link_demo) m.insertAdjacentHTML('afterend', `<p class="dica">Modo demonstração (sem servidor de e-mail): <a href="${esc(r.link_demo)}">abrir link de redefinição</a></p>`);
});
envia('#f-redefinir', async f => {
  await api('redefinir', { data: Object.fromEntries(new FormData(f)) });
  history.replaceState(null, '', location.pathname + location.hash);
  abrirAuth('login', 'Senha alterada. Entre com a nova senha.');
});
$('#ckLoja').addEventListener('change', e => ($('#campoLoja').hidden = !e.target.checked));

/* ---------- Início: busca e lista ---------- */
function preencheCategorias() {
  const opts = state.cats.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('');
  $('#buscaCategoria').insertAdjacentHTML('beforeend', opts);
  $('#prodCategoria').innerHTML = '<option value="">Escolha...</option>' + opts;
}

async function buscar() {
  const q = $('#buscaTexto').value.trim(), cat = $('#buscaCategoria').value, orc = $('#buscaOrcamento').value.trim();
  const lista = $('#listaProdutos');
  lista.innerHTML = '<p class="mudo">Buscando ofertas...</p>';
  try {
    const itens = await api('buscar', { params: { q, cat, orcamento: orc } });
    state.homeOk = true;
    const filtrou = q || cat || orc;
    $('#tituloLista').textContent = filtrou ? 'Resultados da busca' : 'Produtos em destaque';
    $('#contaLista').textContent = itens.length ? `${itens.length} produto${itens.length > 1 ? 's' : ''}` : '';
    lista.innerHTML = itens.length ? itens.map(p => `
      <a class="prod" href="#produto/${p.id}">${thumb(p)}
        <div class="corpo"><span class="cat">${esc(p.categoria)}</span><span class="nome">${esc(p.nome)}</span>
        <span class="de">A partir de</span><span class="preco">${R$(p.menor_total)}</span>
        <span class="cat">com frete, em ${p.n_ofertas} oferta${p.n_ofertas > 1 ? 's' : ''}</span></div></a>`).join('')
      : `<div class="vazio"><p>Nenhum produto encontrado. Tente outro nome, aumente o orçamento ou escolha “Todas as categorias”.</p></div>`;
  } catch (e) { lista.innerHTML = `<div class="vazio"><p>${esc(e.message)}</p></div>`; }
}
$('#formBusca').addEventListener('submit', async e => {
  e.preventDefault();
  if (location.hash && location.hash !== '#home') location.hash = '#home';
  await buscar();
  $('#resultados').scrollIntoView({ behavior: 'smooth' });
});

/* ---------- Página do produto: comparação ---------- */
const MODOS = { custo: 'Melhor custo-benefício', preco: 'Menor preço total', frete: 'Frete grátis', rapida: 'Entrega mais rápida' };
// Custo-benefício: preço total + R$ 3 por dia de espera (quanto menor a nota, melhor).
function ordena(ofs, modo) {
  const l = [...ofs];
  if (modo === 'frete') return l.filter(o => +o.frete === 0).sort((a, b) => a.total - b.total);
  if (modo === 'preco') return l.sort((a, b) => a.total - b.total);
  if (modo === 'rapida') return l.sort((a, b) => a.prazo - b.prazo || a.total - b.total);
  return l.sort((a, b) => (+a.total + a.prazo * 3) - (+b.total + b.prazo * 3));
}

async function carregaProduto(id) {
  const el = $('#produtoConteudo'); el.innerHTML = '<p class="mudo">Carregando...</p>';
  try { state.prod = await api('produto', { params: { id } }); } catch (e) { el.innerHTML = `<div class="vazio"><p>${esc(e.message)}</p><a class="btn" href="#home">Voltar ao início</a></div>`; return; }
  state.ordem = 'custo'; $('#migCat').textContent = state.prod.categoria; document.title = state.prod.nome + ' | APGI connect';
  renderProduto();
}
function renderProduto() {
  const p = state.prod, tot = p.ofertas.map(o => +o.total), lista = ordena(p.ofertas, state.ordem);
  const eco = tot.length > 1 ? Math.max(...tot) - Math.min(...tot) : 0;
  $('#produtoConteudo').innerHTML = `
    <div class="prod-topo">${thumb(p)}<div><h1>${esc(p.nome)}</h1><p>${esc(p.descricao)}</p>
      ${eco > 0 ? `<p class="economia">Escolhendo a oferta de menor total, você economiza ${R$(eco)} em relação à mais cara.</p>` : ''}</div></div>
    <h2>Compare as ofertas</h2>
    <div class="chips" role="group" aria-label="Ordenar ofertas">${Object.entries(MODOS).map(([k, v]) => `<button type="button" data-acao="ordem" data-modo="${k}" aria-pressed="${k === state.ordem}">${v}</button>`).join('')}</div>
    ${lista.length ? lista.map((o, i) => `
      <div class="oferta ${i === 0 && p.ofertas.length > 1 ? 'melhor' : ''}">
        <div>${i === 0 && p.ofertas.length > 1 ? `<span class="selo">${MODOS[state.ordem]}</span>` : ''}<div class="loja">${esc(o.loja)}</div><small>${o.estoque} em estoque</small></div>
        <div>${R$(o.preco)} <small>${freteTxt(o.frete)}</small></div>
        <div><span class="preco">${R$(o.total)}</span><small>total, entrega em ${dias(o.prazo)}</small></div>
        <button class="btn" data-acao="add" data-id="${o.id}">Adicionar ao carrinho</button>
      </div>`).join('') : '<div class="vazio"><p>Nenhuma loja oferece frete grátis para este produto.</p></div>'}`;
}

/* ---------- Carrinho ---------- */
async function carregaCarrinho() {
  const c = state.carrinho = await api('carrinho'); badge(c.quantidade);
  const el = $('#cartConteudo');
  if (!c.itens.length) { el.innerHTML = '<div class="vazio"><p>Seu carrinho está vazio.</p><a class="btn" href="#home">Procurar produtos</a></div>'; return; }
  el.innerHTML = `<div class="cart-grid"><ul class="linhas">${c.itens.map(i => `
    <li class="linha">${thumb(i)}
      <div><a href="#produto/${i.produto_id}"><strong>${esc(i.nome)}</strong></a><br><small class="mudo">Vendido por ${esc(i.loja)}. Entrega em ${dias(i.prazo)}.</small>
        <div class="qtd"><button data-acao="qtd" data-id="${i.id}" data-qtd="${i.qtd - 1}" aria-label="Diminuir quantidade">−</button><span>${i.qtd}</span><button data-acao="qtd" data-id="${i.id}" data-qtd="${i.qtd + 1}" aria-label="Aumentar quantidade">+</button></div>
        <button class="btn-link" data-acao="qtd" data-id="${i.id}" data-qtd="0">Remover</button></div>
      <div><strong>${R$(i.preco * i.qtd)}</strong><br><small class="mudo">${freteTxt(i.frete)}</small></div>
    </li>`).join('')}</ul>${resumo(c)}</div>`;
}
function resumo(c, botao = true) {
  return `<aside class="resumo"><h2>Resumo</h2><dl>
    <div><dt>Produtos (${c.quantidade})</dt><dd>${R$(c.subtotal)}</dd></div>
    <div><dt>Frete</dt><dd>${R$(c.frete)}</dd></div>
    <div class="total"><dt>Total</dt><dd>${R$(c.total)}</dd></div></dl>
    ${botao ? '<a class="btn" href="#checkout">Finalizar compra</a>' : ''}</aside>`;
}

/* ---------- Finalizar compra ---------- */
function pedeLogin(el, texto) {
  el.innerHTML = `<div class="vazio"><p>${texto}</p><button class="btn" data-acao="entrar">Entrar ou criar conta</button></div>`;
  abrirAuth('login', texto);
}
async function carregaCheckout() {
  const el = $('#checkoutConteudo');
  if (!state.user) return pedeLogin(el, 'Entre na sua conta para finalizar a compra. Seu carrinho será mantido.');
  const c = state.carrinho = await api('carrinho'); badge(c.quantidade);
  if (!c.itens.length) { el.innerHTML = '<div class="vazio"><p>Seu carrinho está vazio.</p><a class="btn" href="#home">Procurar produtos</a></div>'; return; }
  el.innerHTML = `<div class="chk-grid"><form id="f-checkout" class="form-caixa">
      <h2>Entrega e pagamento</h2>
      <label>CEP<input type="text" name="cep" inputmode="numeric" maxlength="9" required autocomplete="postal-code" placeholder="00000-000"></label>
      <label>Rua e número<input type="text" name="endereco" required minlength="5" autocomplete="street-address"></label>
      <label>Cidade<input type="text" name="cidade" required autocomplete="address-level2"></label>
      <fieldset class="radios"><legend>Forma de pagamento</legend>
        <label><input type="radio" name="pagamento" value="pix" required> Pix</label>
        <label><input type="radio" name="pagamento" value="cartao"> Cartão de crédito</label>
        <label><input type="radio" name="pagamento" value="boleto"> Boleto bancário</label></fieldset>
      <p class="dica">Pagamento simulado (projeto de TCC): nenhum dado de cartão é pedido e nenhuma cobrança é feita.</p>
      <button type="submit" class="btn">Confirmar pedido de ${R$(c.total)}</button><p class="msg" role="alert"></p></form>
      ${resumo(c, false)}</div>`;
  $('#f-checkout [name=cep]').addEventListener('input', e => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 8); e.target.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
  });
  envia('#f-checkout', async f => {
    const r = await api('checkout', { data: Object.fromEntries(new FormData(f)) }); badge(0);
    el.innerHTML = `<div class="ok-box"><h2>Pedido #${r.pedido} recebido</h2><p>Total de ${R$(r.total)}. Situação: <strong>${esc(r.status)}</strong>.</p><a class="btn" href="#pedidos">Ver meus pedidos</a></div>`;
  });
}

/* ---------- Meus pedidos ---------- */
async function carregaPedidos() {
  const el = $('#pedidosConteudo');
  if (!state.user) return pedeLogin(el, 'Entre na sua conta para ver seus pedidos.');
  const ps = await api('pedidos');
  el.innerHTML = ps.length ? ps.map(p => `<article class="pedido"><header><span>Pedido #${p.id}</span>
      <span class="status">${esc(p.status)}</span><span>${R$(p.total)}</span></header>
      <small class="mudo">${new Date(p.criado_em.replace(' ', 'T')).toLocaleDateString('pt-BR')}. Entrega em ${esc(p.endereco)}</small>
      <ul>${p.itens.map(i => `<li>${i.qtd}x ${esc(i.nome_produto)} (${esc(i.loja_nome)}) ${R$(i.preco * i.qtd)}</li>`).join('')}</ul></article>`).join('')
    : '<div class="vazio"><p>Você ainda não fez pedidos.</p><a class="btn" href="#home">Procurar produtos</a></div>';
}

/* ---------- Painel da loja ---------- */
async function carregaPainel() {
  const av = $('#painelAviso'), box = $('#painelConteudo');
  box.hidden = true; av.innerHTML = '';
  if (!state.user) return pedeLogin(av, 'Entre com a conta da sua loja para acessar o painel.');
  if (state.user.tipo !== 'loja') { av.innerHTML = '<div class="vazio"><p>Este painel é só para contas de loja.</p></div>'; return; }
  box.hidden = false;
  const ofs = await api('minhas_ofertas');
  $('#meusProdutos').innerHTML = ofs.length ? ofs.map(o => `<li><span><strong>${esc(o.nome)}</strong><br><small class="mudo">${R$(o.preco)}, frete ${R$(o.frete)}, ${dias(o.prazo)}, ${o.estoque} em estoque</small></span>
      <button class="btn-link" data-acao="loja-remover" data-id="${o.id}">Remover</button></li>`).join('') : '<li class="mudo">Você ainda não anunciou produtos.</li>';
}
envia('#f-produto', async (f, m) => {
  await api('loja_salvar', { data: new FormData(f) });
  f.reset(); f.elements.frete.value = '0'; m.className = 'msg ok'; m.textContent = 'Produto salvo e já aparece na comparação.';
  state.homeOk = false; carregaPainel();
});

/* ---------- Ações dos botões (delegação de eventos) ---------- */
const ACOES = {
  entrar: () => abrirAuth('login'),
  fechar: () => dlg.close(),
  aba: b => abrirAuth(b.dataset.modo),
  olho: b => { const i = b.previousElementSibling, ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; b.textContent = ver ? 'Ocultar' : 'Mostrar'; },
  sair: async () => { await api('logout', { data: {} }); state.user = null; pintaAuth(); aviso('Você saiu da conta.'); location.hash = '#home'; rota(); },
  ordem: b => { state.ordem = b.dataset.modo; renderProduto(); },
  add: async b => { const c = await api('carrinho_add', { data: { oferta_id: +b.dataset.id, qtd: 1 } }); badge(c.quantidade); aviso('Adicionado ao carrinho.'); },
  qtd: async b => { await api('carrinho_qtd', { data: { oferta_id: +b.dataset.id, qtd: +b.dataset.qtd } }); carregaCarrinho(); },
  'reset-demo': () => { if (confirm('Apagar tudo e voltar aos dados de exemplo? Pedidos, contas e anúncios criados serão perdidos.')) { Dados.resetar(); location.href = location.pathname; } },
  'loja-remover': async b => { await api('loja_remover', { data: { oferta_id: +b.dataset.id } }); state.homeOk = false; carregaPainel(); },
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-acao]'); if (!b) return;
  try { await ACOES[b.dataset.acao]?.(b); } catch (err) { aviso(err.message, true); }
});
$('#menuBtn').addEventListener('click', e => { const a = $('#nav').classList.toggle('aberto'); e.currentTarget.setAttribute('aria-expanded', a); });

/* ---------- Rotas (a página troca conforme o # da URL) ---------- */
async function rota() {
  const [v, arg] = (location.hash.slice(1) || 'home').split('/');
  const ancora = ['como-funciona', 'ajuda'].includes(v), nome = ancora ? 'home' : v;
  const tela = $('#v-' + nome) || $('#v-home');
  $$('.view').forEach(s => (s.hidden = s !== tela));
  $$('#nav a').forEach(a => { const on = a.getAttribute('href') === '#' + v; a.classList.toggle('ativo', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $('#nav').classList.remove('aberto'); document.title = 'APGI connect | Compare e compre materiais de construção';
  window.scrollTo(0, 0);
  try {
    if (ancora) $('#' + v).scrollIntoView();
    if (tela.id === 'v-home' && !state.homeOk) await buscar();
    else if (nome === 'produto') await carregaProduto(arg);
    else if (nome === 'carrinho') await carregaCarrinho();
    else if (nome === 'checkout') await carregaCheckout();
    else if (nome === 'pedidos') await carregaPedidos();
    else if (nome === 'painel') await carregaPainel();
  } catch (e) { aviso(e.message, true); }
}
window.addEventListener('hashchange', rota);

/* ---------- Início do site ---------- */
(async function iniciar() {
  try {
    await Dados.iniciar();
    const s = await api('sessao'); state.user = s.usuario; badge(s.carrinho);
    state.cats = await api('categorias'); preencheCategorias();
  } catch (e) { aviso(e.message, true); }
  pintaAuth();
  const token = new URLSearchParams(location.search).get('token');
  if (token) { $('#tokenReset').value = token; abrirAuth('redefinir'); }
  rota();
})();
