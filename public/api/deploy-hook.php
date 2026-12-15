<?php
// DESLIGADO (410 Gone).
//
// Este endpoint recebia um .tar.gz e trocava a pasta out/ do servidor, protegido por um
// segredo fixo ("X-Deploy-Secret") que estava escrito no codigo - e o repositorio e publico.
// Quem o lesse podia substituir o site inteiro.
//
// Ja ninguem o usa: o botao Publicar chama trigger-deploy.php (sessao do backoffice) e o
// workflow "Deploy to Server" envia o site por FTP. O deploy.sh usa SSH, nao este ficheiro.
// Por isso foi desligado em vez de ficar com um segredo novo a guardar.
//
// Se um dia fizer falta um webhook externo: criar um novo ficheiro com o segredo lido de
// um ficheiro FORA da pasta publica (como o .github_token), comparado com hash_equals().

http_response_code(410);
header('Content-Type: application/json');
header('Cache-Control: no-store');
echo json_encode(array('error' => 'Gone'));
