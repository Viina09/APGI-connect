'use strict';
/* APGI connect | "banco de dados" dentro do navegador (localStorage).
   Faz o papel que o servidor fazia: guarda usuários, lojas, produtos, ofertas, carrinho e pedidos.
   Os dados ficam só neste navegador e neste computador. */
const Dados = (() => {
  const K = 'apgi_db', KS = 'apgi_sessao', KC = 'apgi_carrinho', KF = 'apgi_falhas';
  const ler = (k, pad) => { try { return JSON.parse(localStorage.getItem(k)) ?? pad; } catch { return pad; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { throw new Error('O armazenamento do navegador está cheio. Tente uma imagem menor.'); } };
  const erro = m => { throw new Error(m); };
  const r2 = n => Math.round(n * 100) / 100;
  const tam = s => [...String(s ?? '')].length;
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const db = () => ler(K, null);
  const prox = (d, t) => (d.seq[t] = (d.seq[t] || 0) + 1);

  // "1.299,90" ou "299,90" vira número. Retorna 0 se for inválido.
  function preco(s) {
    s = String(s ?? '').trim().replace(/[^\d,.]/g, '');
    if (!s) return 0;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number(s); return Number.isFinite(n) ? r2(n) : 0;
  }
  // A senha nunca é guardada pura: vira um hash SHA-256 (com o e-mail como "sal").
  async function hash(email, senha) {
    const txt = 'apgi:' + email + ':' + senha, c = globalThis.crypto;
    if (c?.subtle) return [...new Uint8Array(await c.subtle.digest('SHA-256', new TextEncoder().encode(txt)))].map(x => x.toString(16).padStart(2, '0')).join('');
    let h = 0; for (const ch of txt) h = (h * 31 + ch.codePointAt(0)) | 0; return 'x' + h;
  }
  const aleatorio = () => { const a = new Uint8Array(20); (globalThis.crypto?.getRandomValues ? globalThis.crypto.getRandomValues(a) : a.forEach((_, i) => (a[i] = Math.random() * 256))); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };

  /* ---------- Dados de exemplo (fictícios) ---------- */
  async function semear() {
    const d = { seq: {}, usuarios: [], lojas: [], categorias: [], produtos: [], ofertas: [], pedidos: [], tokens: [] };
    for (const [nome, email, tipo] of [['Cliente Teste', 'cliente@teste.com', 'cliente'], ['Loja Teste', 'loja@teste.com', 'loja']])
      d.usuarios.push({ id: prox(d, 'usuarios'), nome, email, senha_hash: await hash(email, '12345678'), tipo });
    [[2, 'Casa Forte Materiais'], [null, 'ConstruMais'], [null, 'Alfa Ferramentas']].forEach(([u, nome]) => d.lojas.push({ id: prox(d, 'lojas'), usuario_id: u, nome }));
    ['Cimento e argamassa', 'Ferramentas', 'Tintas', 'Elétrica', 'Hidráulica', 'Acabamento'].forEach(nome => d.categorias.push({ id: prox(d, 'categorias'), nome }));
    [[1, 'Cimento CP II 50 kg', 'Cimento Portland para obras em geral: lajes, pilares, contrapisos e reboco.'],
     [1, 'Argamassa AC-III 20 kg', 'Argamassa colante para assentamento de porcelanato e pisos em áreas internas e externas.'],
     [2, 'Furadeira de impacto 650 W', 'Furadeira com mandril de 1/2", velocidade variável e reversão. Acompanha maleta.'],
     [2, 'Desempenadeira de aço 28 cm', 'Desempenadeira lisa de aço inox com cabo ergonômico, para massa corrida e acabamento.'],
     [3, 'Tinta acrílica fosca branca 18 L', 'Tinta acrílica para paredes internas e externas, alto rendimento e cobertura.'],
     [3, 'Rolo de lã 23 cm com cabo', 'Rolo para tintas acrílicas e látex, cabo reforçado.'],
     [4, 'Fio flexível 2,5 mm² 100 m', 'Cabo flexível 750 V, antichama, para circuitos de tomadas e iluminação.'],
     [4, 'Disjuntor bipolar 40 A', 'Disjuntor termomagnético bipolar, curva C, padrão DIN.'],
     [5, 'Tubo PVC soldável 25 mm 6 m', 'Tubo marrom para água fria, barra de 6 metros.'],
     [5, 'Torneira de bancada cromada', 'Torneira de bancada para cozinha com acabamento cromado e bica móvel.'],
     [6, 'Porcelanato polido 60x60 cm (caixa 2,2 m²)', 'Porcelanato retificado, acabamento polido, para salas e quartos.'],
     [6, 'Rejunte flexível 1 kg', 'Rejunte flexível para porcelanatos e cerâmicas, várias cores.']]
      .forEach(([c, nome, descricao]) => d.produtos.push({ id: prox(d, 'produtos'), categoria_id: c, nome, descricao, imagem: null }));
    // produto, loja, preço, frete, prazo (dias), estoque
    [[1,1,34.90,12,2,200],[1,2,32.50,18,3,500],[1,3,36.00,0,1,80],[2,1,28.90,10,2,150],[2,2,27.40,15,4,300],
     [3,1,289.90,0,3,15],[3,3,269.00,29.90,2,10],[3,2,299.90,0,5,8],[4,1,39.90,9.90,2,40],[4,3,35.50,14.90,3,60],
     [5,2,329.00,0,4,12],[5,1,349.90,0,3,20],[5,3,318.50,39.90,2,6],[6,1,24.90,8,2,100],[6,2,22.00,11,3,90],
     [7,3,289.00,0,3,25],[7,1,312.00,0,2,18],[7,2,279.90,22,5,30],[8,1,31.90,8,2,60],[8,3,28.90,12,3,50],
     [9,2,26.90,14,3,70],[9,1,29.90,10,2,55],[10,3,64.90,12,2,35],[10,1,59.90,15,3,25],
     [11,1,119.90,0,5,40],[11,2,109.90,0,7,60],[11,3,124.00,0,4,20],[12,1,12.90,7,2,120],[12,2,11.50,9,3,200]]
      .forEach(([p, l, pr, fr, pz, es]) => d.ofertas.push({ id: prox(d, 'ofertas'), produto_id: p, loja_id: l, preco: pr, frete: fr, prazo: pz, estoque: es, ativo: true }));
    return d;
  }

  /* ---------- Apoio ---------- */
  const usuario = () => { const id = ler(KS, null), u = id && db().usuarios.find(x => x.id === id); return u ? { id: u.id, nome: u.nome, tipo: u.tipo } : null; };
  const exigir = tipo => { const u = usuario(); if (!u) erro('Entre na sua conta para continuar.'); if (tipo && u.tipo !== tipo) erro('Você não tem permissão para isso.'); return u; };
  const nomeCat = (d, id) => d.categorias.find(c => c.id === id)?.nome ?? '';
  const ativas = (d, pid) => d.ofertas.filter(o => o.produto_id === pid && o.ativo && o.estoque > 0);
  const lojaDe = (d, uid) => d.lojas.find(l => l.usuario_id === uid) || erro('Loja não encontrada para este usuário.');
  const cartQtd = () => Object.values(ler(KC, {})).reduce((a, b) => a + b, 0);

  function carrinhoDados(d) {
    const c = ler(KC, {}), r = { itens: [], subtotal: 0, frete: 0, total: 0, quantidade: 0 };
    for (const [oid, qtd] of Object.entries(c)) {
      const o = d.ofertas.find(x => x.id === +oid && x.ativo), p = o && d.produtos.find(x => x.id === o.produto_id);
      const q = o ? Math.min(qtd, o.estoque) : 0; if (q < 1) continue;
      r.itens.push({ id: o.id, preco: o.preco, frete: o.frete, prazo: o.prazo, estoque: o.estoque, produto_id: p.id, nome: p.nome, imagem: p.imagem, loja: d.lojas.find(l => l.id === o.loja_id).nome, qtd: q });
      r.subtotal += o.preco * q; r.frete += o.frete; r.quantidade += q; // frete cobrado uma vez por oferta
    }
    r.subtotal = r2(r.subtotal); r.frete = r2(r.frete); r.total = r2(r.subtotal + r.frete); return r;
  }

  // Lê a imagem, reduz para no máximo 640 px e guarda como texto (o localStorage tem ~5 MB).
  function lerImagem(file) {
    return new Promise((ok, no) => {
      if (!file || !file.size) return ok(null);
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return no(new Error('Use uma imagem JPG, PNG ou WEBP.'));
      if (file.size > 5 * 1024 * 1024) return no(new Error('A imagem é maior que 5 MB.'));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 640 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); ok(cv.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => no(new Error('Não foi possível ler a imagem.'));
      img.src = url;
    });
  }

  /* ---------- Ações (mesmos nomes e respostas que a antiga API) ---------- */
  const A = {
    sessao: async () => ({ csrf: '', usuario: usuario(), carrinho: cartQtd() }),
    categorias: async () => [...db().categorias].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),

    buscar: async (_, p) => {
      const d = db(), q = norm(p.q).trim(), cat = +p.cat || 0, orc = preco(p.orcamento), out = [];
      for (const pr of d.produtos) {
        if (cat && pr.categoria_id !== cat) continue;
        if (q && !norm(pr.nome + ' ' + pr.descricao).includes(q)) continue;
        const of = ativas(d, pr.id); if (!of.length) continue;
        const menor_total = r2(Math.min(...of.map(o => o.preco + o.frete)));
        if (orc > 0 && menor_total > orc) continue;
        out.push({ id: pr.id, nome: pr.nome, imagem: pr.imagem, categoria: nomeCat(d, pr.categoria_id), menor_total, menor_preco: Math.min(...of.map(o => o.preco)), n_ofertas: of.length });
      }
      return out.sort((a, b) => a.menor_total - b.menor_total).slice(0, 60);
    },

    produto: async (_, p) => {
      const d = db(), pr = d.produtos.find(x => x.id === +p.id) || erro('Produto não encontrado.');
      return { ...pr, categoria: nomeCat(d, pr.categoria_id), ofertas: ativas(d, pr.id)
        .map(o => ({ id: o.id, preco: o.preco, frete: o.frete, prazo: o.prazo, estoque: o.estoque, loja: d.lojas.find(l => l.id === o.loja_id).nome, total: r2(o.preco + o.frete) }))
        .sort((a, b) => a.total - b.total) };
    },

    // ----- Conta -----
    cadastro: async i => {
      const d = db(), nome = String(i.nome ?? '').trim(), email = String(i.email ?? '').trim().toLowerCase(), senha = String(i.senha ?? '');
      const tipo = i.tipo === 'loja' ? 'loja' : 'cliente', nomeLoja = String(i.nome_loja ?? '').trim();
      if (tam(nome) < 3) erro('Informe seu nome completo.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erro('Informe um e-mail válido.');
      if (senha.length < 8) erro('A senha precisa ter pelo menos 8 caracteres.');
      if (tipo === 'loja' && tam(nomeLoja) < 2) erro('Informe o nome da sua loja.');
      if (d.usuarios.some(u => u.email === email)) erro('Este e-mail já está cadastrado. Tente entrar.');
      const u = { id: prox(d, 'usuarios'), nome, email, senha_hash: await hash(email, senha), tipo };
      d.usuarios.push(u);
      if (tipo === 'loja') d.lojas.push({ id: prox(d, 'lojas'), usuario_id: u.id, nome: nomeLoja });
      gravar(K, d); gravar(KS, u.id);
      return { usuario: { id: u.id, nome, tipo } };
    },

    login: async i => {
      const f = ler(KF, { n: 0, ate: 0 });
      if (f.ate > Date.now()) erro('Muitas tentativas. Aguarde alguns minutos e tente de novo.');
      const email = String(i.email ?? '').trim().toLowerCase(), u = db().usuarios.find(x => x.email === email);
      if (!u || u.senha_hash !== await hash(email, String(i.senha ?? ''))) {
        f.n++; if (f.n >= 5) { f.ate = Date.now() + 5 * 60000; f.n = 0; } gravar(KF, f);
        erro('E-mail ou senha incorretos.');
      }
      gravar(KF, { n: 0, ate: 0 }); gravar(KS, u.id);
      return { usuario: { id: u.id, nome: u.nome, tipo: u.tipo } };
    },

    logout: async () => { localStorage.removeItem(KS); return { ok: true }; },

    esqueci: async i => {
      const d = db(), u = d.usuarios.find(x => x.email === String(i.email ?? '').trim().toLowerCase());
      let link = null;
      if (u) { const t = aleatorio(); d.tokens.push({ usuario_id: u.id, token: t, expira: Date.now() + 30 * 60000 }); gravar(K, d); link = 'index.html?token=' + t; }
      return { msg: 'Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha.', link_demo: link };
    },

    redefinir: async i => {
      const d = db(), senha = String(i.senha ?? '');
      if (senha.length < 8) erro('A senha precisa ter pelo menos 8 caracteres.');
      const t = d.tokens.find(x => x.token === i.token && x.expira > Date.now()) || erro('Link inválido ou expirado. Peça um novo.');
      const u = d.usuarios.find(x => x.id === t.usuario_id);
      u.senha_hash = await hash(u.email, senha); d.tokens = d.tokens.filter(x => x.usuario_id !== u.id); gravar(K, d);
      return { ok: true };
    },

    // ----- Carrinho -----
    carrinho: async () => carrinhoDados(db()),
    carrinho_add: async i => mudaCarrinho(i, true),
    carrinho_qtd: async i => mudaCarrinho(i, false),

    checkout: async i => {
      const u = exigir(), d = db(), cep = String(i.cep ?? '').replace(/\D/g, ''), rua = String(i.endereco ?? '').trim(), cidade = String(i.cidade ?? '').trim();
      if (cep.length !== 8) erro('Informe um CEP com 8 números.');
      if (tam(rua) < 5) erro('Informe a rua e o número.');
      if (tam(cidade) < 2) erro('Informe a cidade.');
      if (!['pix', 'cartao', 'boleto'].includes(i.pagamento)) erro('Escolha a forma de pagamento.');
      const c = carrinhoDados(d); if (!c.itens.length) erro('Seu carrinho está vazio.');
      // confere o estoque de tudo antes de baixar qualquer item
      for (const it of c.itens) { const o = d.ofertas.find(x => x.id === it.id); if (o.estoque < ler(KC, {})[it.id]) erro('Um item ficou sem estoque: ' + it.nome + '. Revise o carrinho.'); }
      c.itens.forEach(it => { d.ofertas.find(x => x.id === it.id).estoque -= it.qtd; });
      const status = i.pagamento === 'boleto' ? 'Aguardando pagamento' : 'Pago (simulado)';
      const p = { id: prox(d, 'pedidos'), usuario_id: u.id, total: c.total, pagamento: i.pagamento, status, criado_em: new Date().toISOString(),
        endereco: `${rua}, ${cidade} - CEP ${cep.slice(0, 5)}-${cep.slice(5)}`,
        itens: c.itens.map(it => ({ nome_produto: it.nome, loja_nome: it.loja, preco: it.preco, frete: it.frete, qtd: it.qtd })) };
      d.pedidos.push(p); gravar(K, d); gravar(KC, {});
      return { pedido: p.id, total: p.total, status };
    },

    pedidos: async () => { const u = exigir(); return db().pedidos.filter(p => p.usuario_id === u.id).sort((a, b) => b.id - a.id); },

    // ----- Painel da loja -----
    minhas_ofertas: async () => {
      const u = exigir('loja'), d = db(), l = lojaDe(d, u.id);
      return d.ofertas.filter(o => o.loja_id === l.id && o.ativo).sort((a, b) => b.id - a.id)
        .map(o => ({ id: o.id, nome: d.produtos.find(p => p.id === o.produto_id).nome, preco: o.preco, frete: o.frete, prazo: o.prazo, estoque: o.estoque }));
    },

    loja_salvar: async data => {
      const u = exigir('loja'), i = data instanceof FormData ? Object.fromEntries(data) : data, d = db(), l = lojaDe(d, u.id);
      const nome = String(i.nome ?? '').trim(), cat = +i.categoria_id, pr = preco(i.preco), fr = preco(i.frete ?? '0'), prazo = +i.prazo, est = +i.estoque;
      if (tam(nome) < 3) erro('Informe o nome do produto.');
      if (pr <= 0 || pr > 999999) erro('Informe um preço válido.');
      if (!(prazo >= 1 && prazo <= 60)) erro('O prazo deve ser de 1 a 60 dias.');
      if (!(est >= 1 && est <= 9999)) erro('Informe o estoque (1 a 9999).');
      if (!d.categorias.some(c => c.id === cat)) erro('Escolha uma categoria.');
      const img = await lerImagem(i.imagem);
      let p = d.produtos.find(x => norm(x.nome) === norm(nome));
      if (p) { if (img && !p.imagem) p.imagem = img; }   // produto já existe: a loja entra na comparação
      else { p = { id: prox(d, 'produtos'), categoria_id: cat, nome, descricao: String(i.descricao ?? '').trim().slice(0, 500), imagem: img }; d.produtos.push(p); }
      const o = d.ofertas.find(x => x.produto_id === p.id && x.loja_id === l.id && x.ativo);
      if (o) Object.assign(o, { preco: pr, frete: fr, prazo, estoque: est });   // a loja já anunciava: atualiza
      else d.ofertas.push({ id: prox(d, 'ofertas'), produto_id: p.id, loja_id: l.id, preco: pr, frete: fr, prazo, estoque: est, ativo: true });
      gravar(K, d); return { ok: true };
    },

    loja_remover: async i => {
      const u = exigir('loja'), d = db(), l = lojaDe(d, u.id), o = d.ofertas.find(x => x.id === +i.oferta_id && x.loja_id === l.id);
      if (o) { o.ativo = false; gravar(K, d); } return { ok: true };
    },
  };

  function mudaCarrinho(i, somar) {
    const d = db(), oid = +i.oferta_id, o = d.ofertas.find(x => x.id === oid && x.ativo) || erro('Oferta indisponível.');
    const c = ler(KC, {}), qtd = Math.trunc(+i.qtd) || 0;
    const novo = Math.min(somar ? (c[oid] || 0) + qtd : qtd, o.estoque, 20);
    if (novo < 1) delete c[oid]; else c[oid] = novo;
    gravar(KC, c); return carrinhoDados(d);
  }

  return {
    async iniciar() { if (!db()) gravar(K, await semear()); },
    chamar(acao, { data, params } = {}) { return A[acao] ? A[acao](data ?? {}, params ?? {}) : Promise.reject(new Error('Ação desconhecida.')); },
    resetar() { [K, KS, KC, KF].forEach(k => localStorage.removeItem(k)); },
  };
})();
