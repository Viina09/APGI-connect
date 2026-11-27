<?php
/* APGI connect | configuração do PHP (não usa banco de dados). */
const NOME_SITE        = 'APGI connect';
const EMAIL_DESTINO    = 'contato@apgiconnect.com';      // quem recebe as mensagens da Ajuda
const EMAIL_REMETENTE  = 'nao-responder@apgiconnect.com'; // "De:" dos e-mails enviados pelo site
const URL_SITE         = '';                              // ex.: 'https://meusite.com.br/apgi' (vazio = detecta sozinho)

/* true  = NÃO envia e-mail de verdade: grava um .txt em php/emails-teste/ (ideal para testar e mostrar no TCC)
   false = envia com mail() (precisa de servidor de e-mail configurado na hospedagem) */
const MODO_TESTE       = true;
