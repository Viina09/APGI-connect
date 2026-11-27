<?php
/* Ponto 4: confirma o pedido. Recalcula o total no servidor e envia o e-mail de confirmação.
   O pedido em si continua guardado no navegador (Meus pedidos). */
require __DIR__ . '/util.php';
so_post();
$d = entrada();

$email = limpa($d['email'] ?? '', 150);
if (!email_ok($email)) { resp(['ok' => false, 'erro' => 'E-mail inválido.'], 400); }
$itens = $d['itens'] ?? [];
if (!is_array($itens) || !$itens || count($itens) > 50) { resp(['ok' => false, 'erro' => 'Itens inválidos.'], 400); }

$subtotal = 0.0; $frete = 0.0; $linhas = [];
foreach ($itens as $it) {
    $preco = (float) ($it['preco'] ?? 0); $fr = (float) ($it['frete'] ?? 0); $q = (int) ($it['qtd'] ?? 0);
    if ($preco <= 0 || $preco > 999999 || $fr < 0 || $fr > 99999 || $q < 1 || $q > 999) { resp(['ok' => false, 'erro' => 'Item inválido.'], 400); }
    $subtotal += $preco * $q; $frete += $fr;                         // frete cobrado uma vez por oferta
    $linhas[] = sprintf('%dx %s (%s) - R$ %s', $q, limpa($it['nome_produto'] ?? '', 120), limpa($it['loja_nome'] ?? '', 80), number_format($preco * $q, 2, ',', '.'));
}
$total = round($subtotal + $frete, 2);
$confere = abs($total - (float) ($d['total'] ?? 0)) < 0.01;

$numero = (int) ($d['pedido'] ?? 0);
$texto = "Olá, " . limpa($d['nome'] ?? '', 100) . "!\n\nRecebemos o seu pedido #$numero.\n\n" . implode("\n", $linhas) .
    "\n\nSubtotal: R$ " . number_format($subtotal, 2, ',', '.') . "\nFrete: R$ " . number_format($frete, 2, ',', '.') .
    "\nTotal: R$ " . number_format($total, 2, ',', '.') . "\nPagamento: " . limpa($d['pagamento'] ?? '', 20) .
    "\nEntrega em: " . limpa($d['endereco'] ?? '', 200) . "\n\nPagamento simulado: nenhuma cobrança real foi feita.";
$ok = enviar_email($email, "Pedido #$numero recebido - " . NOME_SITE, $texto);
resp(['ok' => $ok, 'total_confere' => $confere, 'total_servidor' => $total]);
