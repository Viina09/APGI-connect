<?php
/* Ponto 3: envia por e-mail o link de redefinição de senha.
   O token é gerado pelo JavaScript (js/dados.js); aqui só montamos e enviamos o e-mail. */
require __DIR__ . '/util.php';
so_post();
$d = entrada();

$email = limpa($d['email'] ?? '', 150);
$link  = (string) ($d['link'] ?? '');
if (!email_ok($email) || !preg_match('/token=([a-f0-9]{40})$/', $link, $m)) { resp(['ok' => false, 'erro' => 'Dados inválidos.'], 400); }
limite('recuperar', 60);

$url = url_base() . '/index.html?token=' . $m[1];
$ok = enviar_email($email, 'Redefinir senha - ' . NOME_SITE,
    "Olá!\n\nRecebemos um pedido para criar uma nova senha no " . NOME_SITE . ".\nAcesse o link abaixo (vale por 30 minutos):\n\n$url\n\nSe não foi você, ignore este e-mail.");
resp(['ok' => $ok]);
