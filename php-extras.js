'use strict';
/* APGI connect | ponte opcional com o PHP.
   Não altera dados.js nem script.js. Se o PHP não estiver rodando, tudo funciona como antes (só no navegador). */
(() => {
  if (typeof Dados === 'undefined') return;
  const original = Dados.chamar.bind(Dados);
  const PHP = 'php/';
  const lerLS = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  async function postJson(arquivo, corpo) {
    try {
      const r = await fetch(PHP + arquivo, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      return await r.json();
    } catch { return null; }
  }

  /* Ponto 1: manda a imagem para o PHP e guarda só o caminho no navegador */
  async function enviaImagem(file) {
    try {
      const fd = new FormData(); fd.append('imagem', file);
      const j = await (await fetch(PHP + 'upload.php', { method: 'POST', body: fd })).json();
      return j.ok ? j.url : null;
    } catch { return null; }
  }
  function guardaCaminho(nome, url) {
    try {
      const db = lerLS('apgi_db'), p = db && db.produtos.find(x => norm(x.nome) === norm(nome));
      if (p && !p.imagem) { p.imagem = url; localStorage.setItem('apgi_db', JSON.stringify(db)); }
    } catch { /* sem problema: o produto fica sem imagem */ }
  }

  /* Ponto 4: manda o pedido recém-criado para o PHP confirmar por e-mail */
  function confirmaPedido(id) {
    const db = lerLS('apgi_db'), uid = lerLS('apgi_sessao');
    const u = db && db.usuarios.find(x => x.id === uid), p = db && db.pedidos.find(x => x.id === id);
    if (u && p) postJson('pedido.php', { pedido: p.id, nome: u.nome, email: u.email, endereco: p.endereco, pagamento: p.pagamento, total: p.total, itens: p.itens });
  }

  Dados.chamar = async function (acao, op = {}) {
    if (acao === 'loja_salvar' && op.data instanceof FormData) {
      const arq = op.data.get('imagem');
      if (arq && arq.size) {
        const url = await enviaImagem(arq);
        if (url) {                                         // PHP respondeu: salva o produto sem converter a imagem
          op.data.set('imagem', new File([], ''));
          const r = await original(acao, op);
          guardaCaminho(op.data.get('nome'), url);
          return r;
        }                                                  // PHP indisponível: segue o caminho antigo (imagem no navegador)
      }
    }
    const r = await original(acao, op);
    if (acao === 'esqueci' && r && r.link_demo) postJson('recuperar.php', { email: op.data && op.data.email, link: r.link_demo });  // Ponto 3
    if (acao === 'checkout' && r && r.pedido) confirmaPedido(r.pedido);
    return r;
  };

  /* Ponto 2: formulário de contato dentro da seção Ajuda */
  function formContato() {
    const sec = document.getElementById('ajuda'); if (!sec) return;
    const f = document.createElement('form');
    f.className = 'form-caixa'; f.style.cssText = 'grid-column:1/-1;max-width:640px';
    f.innerHTML = `<h2>Fale com a gente</h2>
      <label>Nome<input type="text" name="nome" required minlength="3" maxlength="100" autocomplete="name"></label>
      <label>E-mail<input type="email" name="email" required maxlength="150" autocomplete="email"></label>
      <label>Mensagem<textarea name="mensagem" rows="4" required minlength="10" maxlength="1500"></textarea></label>
      <input type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
      <button type="submit" class="btn">Enviar mensagem</button><p class="msg" role="alert"></p>`;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const m = f.querySelector('.msg'), b = f.querySelector('button');
      b.disabled = true; m.className = 'msg'; m.textContent = 'Enviando...';
      const r = await postJson('contato.php', Object.fromEntries(new FormData(f)));
      b.disabled = false;
      if (r && r.ok) { f.reset(); m.className = 'msg ok'; m.textContent = r.msg; }
      else { m.className = 'msg erro'; m.textContent = (r && r.erro) || 'Servidor PHP indisponível. Escreva para contato@apgiconnect.com.'; }
    });
    sec.appendChild(f);
  }
  formContato();
})();
