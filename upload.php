<?php
/* Ponto 1: recebe a imagem do produto, confere e salva em img/produtos/. Devolve o caminho. */
require __DIR__ . '/util.php';
so_post();

if (!isset($_FILES['imagem']) || $_FILES['imagem']['error'] !== UPLOAD_ERR_OK) {
    resp(['ok' => false, 'erro' => 'Nenhuma imagem recebida.'], 400);
}
$f = $_FILES['imagem'];
if ($f['size'] > 2 * 1024 * 1024) { resp(['ok' => false, 'erro' => 'A imagem é maior que 2 MB.'], 400); }

$info = @getimagesize($f['tmp_name']);              // confere o conteúdo, não só o nome do arquivo
$tipos = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'];
if (!$info || !isset($tipos[$info[2]])) { resp(['ok' => false, 'erro' => 'Use uma imagem JPG, PNG ou WEBP.'], 400); }

$dir = dirname(__DIR__) . '/img/produtos';
if (!is_dir($dir) && !@mkdir($dir, 0775, true)) { resp(['ok' => false, 'erro' => 'Pasta de imagens indisponível.'], 500); }

$nome = bin2hex(random_bytes(8)) . '.' . $tipos[$info[2]];   // nome aleatório: ninguém sobrescreve nada
if (!move_uploaded_file($f['tmp_name'], $dir . '/' . $nome)) { resp(['ok' => false, 'erro' => 'Não foi possível salvar a imagem.'], 500); }

resp(['ok' => true, 'url' => 'img/produtos/' . $nome]);
