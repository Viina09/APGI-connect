<?php
declare(strict_types=1);
require __DIR__ . '/config.php';

/* Se o PHP não tiver a extensão mbstring, usa versões simples (acentos continuam funcionando). */
if (!function_exists('mb_substr')) { function mb_substr($s, $i, $l = null) { return implode('', array_slice(preg_split('//u', (string) $s, -1, PREG_SPLIT_NO_EMPTY), $i, $l)); } }
if (!function_exists('mb_strlen')) { function mb_strlen($s) { return count(preg_split('//u', (string) $s, -1, PREG_SPLIT_NO_EMPTY)); } }

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
if (session_status() !== PHP_SESSION_ACTIVE) { session_start(); }

function resp(array $dados, int $codigo = 200) {
    http_response_code($codigo);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

function so_post(): void {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { resp(['ok' => false, 'erro' => 'Use o método POST.'], 405); }
}

/* Lê o corpo JSON; se não for JSON, usa $_POST. */
function entrada(): array {
    $j = json_decode(file_get_contents('php://input') ?: '', true);
    return is_array($j) ? $j : $_POST;
}

/* Tira quebras de linha (evita injeção de cabeçalho em e-mail) e limita o tamanho. */
function limpa($s, int $max = 200): string {
    $s = trim((string) preg_replace('/[\r\n\t]+/', ' ', (string) $s));
    return mb_substr($s, 0, $max);
}

function email_ok(string $e): bool { return (bool) filter_var($e, FILTER_VALIDATE_EMAIL); }

/* Limita a frequência de uso (por visitante) para ninguém usar o site para mandar spam. */
function limite(string $chave, int $segundos): void {
    $agora = time();
    if (isset($_SESSION['lim_' . $chave]) && $agora - $_SESSION['lim_' . $chave] < $segundos) {
        resp(['ok' => false, 'erro' => 'Aguarde alguns segundos e tente de novo.'], 429);
    }
    $_SESSION['lim_' . $chave] = $agora;
}

function url_base(): string {
    if (URL_SITE !== '') { return rtrim(URL_SITE, '/'); }
    $host = preg_match('/^[a-z0-9.\-]+(:\d+)?$/i', $_SERVER['HTTP_HOST'] ?? '') ? $_SERVER['HTTP_HOST'] : 'localhost';
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    $pasta = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/php/x.php'))), '/');
    return ($https ? 'https' : 'http') . '://' . $host . $pasta;
}

function enviar_email(string $para, string $assunto, string $texto, string $responder = ''): bool {
    if (MODO_TESTE) {
        $dir = __DIR__ . '/emails-teste';
        if (!is_dir($dir)) { @mkdir($dir, 0775, true); }
        $arq = $dir . '/' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.txt';
        $conteudo = "Para: $para\nAssunto: $assunto\n" . ($responder ? "Responder para: $responder\n" : '') . "\n$texto\n";
        return file_put_contents($arq, $conteudo) !== false;
    }
    $cab  = "From: " . NOME_SITE . " <" . EMAIL_REMETENTE . ">\r\n";
    if ($responder !== '' && email_ok($responder)) { $cab .= "Reply-To: $responder\r\n"; }
    $cab .= "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n";
    return @mail($para, '=?UTF-8?B?' . base64_encode($assunto) . '?=', $texto, $cab);
}
