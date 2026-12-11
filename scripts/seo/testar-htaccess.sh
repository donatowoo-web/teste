#!/bin/bash
# Testa as regras de redireção de public/.htaccess num Apache local (nada sai da máquina).
#
# Uso:  bash scripts/seo/testar-htaccess.sh                 # site de teste mínimo
#       bash scripts/seo/testar-htaccess.sh --sitio out     # o site real (out/, depois do build):
#                                                            testa TODOS os URLs do sitemap
# Precisa do Apache (httpd) com mod_rewrite: vem no macOS em /usr/sbin/httpd.
# Cria uma pasta temporária com a estrutura de um site exportado (pastas com
# index.html, como em out/), copia o .htaccess REAL do repositório e verifica,
# com pedidos curl, para onde vai cada variante de URL e quantos saltos tem.

set -u
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
HTTPD="${HTTPD:-$(command -v httpd || echo /usr/sbin/httpd)}"
PORTA="${PORTA:-8089}"
TMP="$(mktemp -d /tmp/htaccess-teste.XXXXXX)"
DOC="$TMP/docroot"
SITIO=""
[ "${1:-}" = "--sitio" ] && SITIO="$(cd "${2:-out}" && pwd)"

if [ ! -x "$HTTPD" ]; then
  echo "httpd não encontrado (define HTTPD=/caminho/para/httpd)"; exit 2
fi

# --- site de teste ---
if [ -z "$SITIO" ]; then
mkdir -p "$DOC/construcao-em-lsf" "$DOC/produto/toronto" "$DOC/blog" "$DOC/Casas" \
         "$DOC/como-escolher-uma-empresa-de-construção-em-aço-Leve" "$DOC/construcao-em-madeira" "$DOC/recrutamento"
for d in construcao-em-lsf produto/toronto blog Casas construcao-em-madeira recrutamento \
         "como-escolher-uma-empresa-de-construção-em-aço-Leve"; do
  echo "<html>$d</html>" > "$DOC/$d/index.html"
done
echo "<html>home</html>" > "$DOC/index.html"
echo "pdf" > "$DOC/ficha.pdf"
echo "<urlset/>" > "$DOC/sitemap.xml"
cp "$RAIZ/public/.htaccess" "$DOC/.htaccess"
else
  DOC="$SITIO"
  cmp -s "$RAIZ/public/.htaccess" "$DOC/.htaccess" || { echo "out/.htaccess difere de public/.htaccess: refaz o build"; exit 2; }
fi

MODS="$(dirname "$HTTPD")/../libexec/apache2"
[ -d "$MODS" ] || MODS="/usr/libexec/apache2"
cat > "$TMP/httpd.conf" <<EOF
ServerRoot "$TMP"
Listen 127.0.0.1:$PORTA
PidFile "$TMP/httpd.pid"
ErrorLog "$TMP/erro.log"
LoadModule mpm_prefork_module $MODS/mod_mpm_prefork.so
LoadModule authz_core_module $MODS/mod_authz_core.so
LoadModule dir_module $MODS/mod_dir.so
LoadModule mime_module $MODS/mod_mime.so
LoadModule alias_module $MODS/mod_alias.so
LoadModule rewrite_module $MODS/mod_rewrite.so
LoadModule headers_module $MODS/mod_headers.so
LoadModule unixd_module $MODS/mod_unixd.so
LoadModule log_config_module $MODS/mod_log_config.so
TypesConfig /etc/apache2/mime.types
DocumentRoot "$DOC"
ServerName localhost
<Directory "$DOC">
  AllowOverride All
  Require all granted
  Options -Indexes
</Directory>
EOF

"$HTTPD" -f "$TMP/httpd.conf" -k start 2>"$TMP/start.log" || { cat "$TMP/start.log"; exit 2; }
trap '"$HTTPD" -f "$TMP/httpd.conf" -k stop >/dev/null 2>&1; sleep 0.5; rm -rf "$TMP"' EXIT
for _ in 1 2 3 4 5 6 7 8 9 10; do curl -s -o /dev/null "http://127.0.0.1:$PORTA/" && break; sleep 0.3; done

FALHAS=0
TOTAL=0
# verifica <descrição> <host> <caminho> <código esperado> <Location esperado ou ->
verifica() {
  local desc="$1" host="$2" caminho="$3" cod_esp="$4" loc_esp="$5"
  local saida cod loc
  saida="$(curl -s -o /dev/null -H "Host: $host" -w '%{http_code}|%{redirect_url}' "http://127.0.0.1:$PORTA$caminho")"
  cod="${saida%%|*}"; loc="${saida#*|}"
  # %c3 e %C3 são o mesmo endereço (RFC 3986): compara com o hexadecimal em maiúsculas
  loc="$(echo "$loc" | perl -pe 's/%([0-9a-f]{2})/"%".uc($1)/ge')"
  TOTAL=$((TOTAL+1))
  if [ "$cod" = "$cod_esp" ] && { [ "$loc_esp" = "-" ] || [ "$loc" = "$loc_esp" ]; }; then
    [ -z "$SITIO" ] && printf '  ok   %-58s %s %s\n' "$desc" "$cod" "$loc"
  else
    printf '  FALHA %-57s esperado %s %s, obtido %s %s\n' "$desc" "$cod_esp" "$loc_esp" "$cod" "$loc"
    FALHAS=$((FALHAS+1))
  fi
}

W="www.evaplace.pt"; N="evaplace.pt"; B="https://www.evaplace.pt"
if [ -z "$SITIO" ]; then
echo "Regras de public/.htaccess (cada linha tem de ser UM só salto):"
verifica "www, página com barra: 200, sem redirecionar"      $W /construcao-em-lsf/ 200 -
verifica "www, página sem barra -> com barra"                $W /construcao-em-lsf 301 "$B/construcao-em-lsf/"
verifica "sem www, sem barra -> www com barra (1 salto)"     $N /construcao-em-lsf 301 "$B/construcao-em-lsf/"
verifica "sem www, com barra -> www com barra"               $N /construcao-em-lsf/ 301 "$B/construcao-em-lsf/"
verifica "sem www, página inicial"                           $N / 301 "$B/"
verifica "www, página inicial: 200"                          $W / 200 -
verifica "subpágina sem barra (/produto/toronto)"            $W /produto/toronto 301 "$B/produto/toronto/"
verifica "subpágina sem www e sem barra (1 salto)"           $N /produto/toronto 301 "$B/produto/toronto/"
verifica "www em maiúsculas conta como www"                  WWW.EVAPLACE.PT /blog/ 200 -
verifica "query (UTM) mantém-se: www sem barra"              $W "/blog?utm_source=x&utm_campaign=y" 301 "$B/blog/?utm_source=x&utm_campaign=y"
verifica "query (UTM) mantém-se: sem www sem barra"          $N "/blog?utm_source=x" 301 "$B/blog/?utm_source=x"
verifica "ficheiro (pdf) em www: 200"                        $W /ficha.pdf 200 -
verifica "ficheiro (pdf) sem www: sem barra no fim"          $N /ficha.pdf 301 "$B/ficha.pdf"
verifica "página que não existe em www: 404 (sem redirecionar)" $W /nao-existe 404 -
verifica "página que não existe sem www: só o www"           $N /nao-existe 301 "$B/nao-existe"
verifica "pasta de fotos /Casas sem barra"                   $N /Casas 301 "$B/Casas/"
verifica "slug com acentos sem barra (www)"                  $W "/como-escolher-uma-empresa-de-constru%C3%A7%C3%A3o-em-a%C3%A7o-Leve" 301 "$B/como-escolher-uma-empresa-de-constru%C3%A7%C3%A3o-em-a%C3%A7o-Leve/"
verifica "slug com acentos sem www e sem barra"              $N "/como-escolher-uma-empresa-de-constru%C3%A7%C3%A3o-em-a%C3%A7o-Leve" 301 "$B/como-escolher-uma-empresa-de-constru%C3%A7%C3%A3o-em-a%C3%A7o-Leve/"
verifica "slug com acentos com barra (www): 200"             $W "/como-escolher-uma-empresa-de-constru%C3%A7%C3%A3o-em-a%C3%A7o-Leve/" 200 -
echo "Endereços antigos (continuam a ir num só salto para o destino final):"
verifica "antigo: /wood-frame (sem www)"                     $N /wood-frame 301 "$B/construcao-em-madeira/"
verifica "antigo: /wood-frame/ (www)"                        $W /wood-frame/ 301 "$B/construcao-em-madeira/"
verifica "antigo: /aco-leve"                                 $N /aco-leve 301 "$B/construcao-em-lsf/"
verifica "antigo: /recrutamentos/ajudante-trolha"            $N /recrutamentos/ajudante-trolha 301 "$B/recrutamento/ajudante-de-trolha/"
verifica "antigo: /home"                                     $N /home 301 "$B/"
verifica "antigo com acentos no destino (NE)"                $N /empresa-de-construcao-credivel-como-escolher 301 "$B/como-escolher-uma-empresa-de-constru%C3%A7%C3%A3o-em-a%C3%A7o-Leve/"
echo "Artigos juntados noutro (dez/2026): um só 301 para o artigo que ficou, com e sem barra, com e sem www:"
verifica "juntado: guia LSF vs madeira 2026 (www, com barra)" $W /lsf-aco-leve-vs-casas-de-madeira-guia-completo-2026-o-que-realmente-influencia-a-sua-decisao-e-o/ 301 "$B/guia-casas-madeira-lsf/"
verifica "juntado: guia LSF vs madeira 2026 (sem barra)"      $W /lsf-aco-leve-vs-casas-de-madeira-guia-completo-2026-o-que-realmente-influencia-a-sua-decisao-e-o 301 "$B/guia-casas-madeira-lsf/"
verifica "juntado: guia LSF vs madeira 2026 (sem www)"        $N /lsf-aco-leve-vs-casas-de-madeira-guia-completo-2026-o-que-realmente-influencia-a-sua-decisao-e-o/ 301 "$B/guia-casas-madeira-lsf/"
verifica "juntado: IVA 648 mil € (www, com barra)"            $W /iva-de-6-na-construcao-de-casas-ate-648-mil-euros-o-que-muda-e-porque/ 301 "$B/o-que-e-realmente-o-iva-a-6-na-construcao/"
verifica "juntado: IVA 648 mil € (sem barra)"                 $W /iva-de-6-na-construcao-de-casas-ate-648-mil-euros-o-que-muda-e-porque 301 "$B/o-que-e-realmente-o-iva-a-6-na-construcao/"
verifica "juntado: IVA 648 mil € (sem www)"                   $N /iva-de-6-na-construcao-de-casas-ate-648-mil-euros-o-que-muda-e-porque/ 301 "$B/o-que-e-realmente-o-iva-a-6-na-construcao/"
verifica "antigo «…-por-que» salta direto ao artigo final"    $W /iva-de-6-na-construcao-de-casas-ate-648-mil-euros-o-que-muda-e-por-que/ 301 "$B/o-que-e-realmente-o-iva-a-6-na-construcao/"
verifica "antigo «…-por-que» (sem www, sem barra)"            $N /iva-de-6-na-construcao-de-casas-ate-648-mil-euros-o-que-muda-e-por-que 301 "$B/o-que-e-realmente-o-iva-a-6-na-construcao/"
echo "Prefixo /en/ e sitemap:"
verifica "/en"                                               $W /en 301 "$B/"
verifica "/en/"                                              $N /en/ 301 "$B/"
verifica "/en/blog (sem www)"                                $N /en/blog 301 "$B/blog/"
verifica "/en/blog/ (www)"                                   $W /en/blog/ 301 "$B/blog/"
verifica "/en/blog/?a=1 mantém a query"                     $N "/en/blog/?a=1" 301 "$B/blog/?a=1"
verifica "/en/ficha.pdf (ficheiro)"                          $W /en/ficha.pdf 301 "$B/ficha.pdf"
verifica "/sitemap_index.xml num só salto"                   $N /sitemap_index.xml 301 "$B/sitemap.xml"
verifica "sitemap.xml em www: 200"                           $W /sitemap.xml 200 -
else
  echo "Todos os URLs de $SITIO/sitemap.xml (4 variantes cada; o http→https do alojamento não entra aqui):"
  N_URLS=0
  while IFS= read -r loc; do
    N_URLS=$((N_URLS+1))
    caminho="${loc#https://www.evaplace.pt}"          # /xxx/  ou /
    sem="${caminho%/}"; [ -z "$sem" ] && sem="/"
    verifica "www + barra (final)  $caminho"          $W "$caminho" 200 -
    [ "$sem" != "/" ] && verifica "www sem barra         $caminho" $W "$sem" 301 "$loc"
    verifica "sem www + barra      $caminho"          $N "$caminho" 301 "$loc"
    [ "$sem" != "/" ] && verifica "sem www sem barra     $caminho" $N "$sem" 301 "$loc"
  done < <(grep -o '<loc>[^<]*</loc>' "$SITIO/sitemap.xml" | sed 's/<[^>]*>//g')
  echo "$N_URLS URLs do sitemap testados."
fi

echo
if [ "$FALHAS" -eq 0 ]; then echo "✓ $TOTAL/$TOTAL verificações passaram."; else echo "✗ $FALHAS de $TOTAL falharam."; fi
exit $((FALHAS>0))
