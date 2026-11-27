<?php
/* Ponto 2: formulário de contato da seção Ajuda. */
require __DIR__ . '/util.php';
so_post();
$d = entrada();

if (!empty($d['site'])) { resp(['ok' => true, 'msg' => 'Mensagem enviada.']); }   // campo-isca: robôs preenchem, pessoas não

$nome  = limpa($d['nome'] ?? '', 100);
$email = limpa($d['email'] ?? '', 150);
$msg   = trim(mb_substr((string) ($d['mensagem'] ?? ''), 0, 1500));

if (mb_strlen($nome) < 3)   { resp(['ok' => false, 'erro' => 'Informe seu nome.'], 400); }
if (!email_ok($email))      { resp(['ok' => false, 'erro' => 'Informe um e-mail válido.'], 400); }
if (mb_strlen($msg) < 10)   { resp(['ok' => false, 'erro' => 'Escreva uma mensagem com pelo menos 10 caracteres.'], 400); }
limite('contato', 30);

$ok = enviar_email(EMAIL_DESTINO, 'Contato pelo site: ' . $nome, "Nome: $nome\nE-mail: $email\n\nMensagem:\n$msg", $email);
$ok ? resp(['ok' => true, 'msg' => 'Mensagem enviada. Obrigado pelo contato!'])
    : resp(['ok' => false, 'erro' => 'Não foi possível enviar agora.'], 500);
