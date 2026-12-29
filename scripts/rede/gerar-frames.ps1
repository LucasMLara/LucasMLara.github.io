# Gera os frames da cena de rede da secao do agente (rede.js) a partir do video.
# Uso, na raiz do repo:  .\scripts\rede\gerar-frames.ps1 -Video caminho\do\video.mp4
# Precisa do ffmpeg no PATH. O video original (1080x1920, 130 quadros) fica fora do git.
#
# Usa 1 quadro a cada 2 (65 no total), em dois recortes:
#   paisagem: faixa central 1080x800, para telas largas
#   retrato:  quadro inteiro em 640x1138, para celular
param([Parameter(Mandatory = $true)][string]$Video)

$destino = Join-Path $PSScriptRoot '..\..\Images\rede'
$recortes = @{
    paisagem = 'crop=1080:800:0:550'
    retrato  = 'scale=640:-2'
}
foreach ($nome in $recortes.Keys) {
    $pasta = Join-Path $destino $nome
    New-Item -ItemType Directory -Force $pasta | Out-Null
    ffmpeg -v error -y -i $Video -vf "select='not(mod(n,2))',$($recortes[$nome])" `
        -fps_mode passthrough -c:v libwebp -quality 72 (Join-Path $pasta '%02d.webp')
    if ($LASTEXITCODE -ne 0) { throw "Falha ao gerar os frames ($nome)." }
}
