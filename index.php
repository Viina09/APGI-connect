<?php
/* Página inicial com PHP. Lê o index.html (que continua IGUAL ao original) e liga a ponte
   js/php-extras.js antes do script.js. Assim nenhum arquivo HTML/CSS/JS original precisa ser editado.
   Abrir o index.html direto continua funcionando, só que sem as funções de PHP. */
$arquivo = __DIR__ . '/index.html';
$html = is_file($arquivo) ? file_get_contents($arquivo) : '';
$alvo = '<script src="js/script.js" defer></script>';
$extra = '<script src="js/php-extras.js" defer></script>';
if ($html !== '' && strpos($html, $alvo) !== false) {
    $html = str_replace($alvo, $extra . "\n" . $alvo, $html);
}
header('Content-Type: text/html; charset=UTF-8');
echo $html;
