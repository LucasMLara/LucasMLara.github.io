# Prepara os assets do hero WebGL (Fase 2A).
# Uso, na raiz do repo:  .\scripts\hero\preparar.ps1
# Argumentos extras vão direto para o preparar.py, ex.: .\scripts\hero\preparar.ps1 --lado-mapas 900
#
# Cria scripts\hero\.venv (fora do git) com Python 3.13, instala as dependências
# (torch CPU, ~300 MB de pacotes) e gera os arquivos em Images\hero\.
# Na primeira execução também baixa os modelos: rembg u2net_human_seg (~176 MB)
# e Depth Anything V2 Small (~99 MB), que ficam no cache do usuário.

# Sem $ErrorActionPreference = 'Stop': no PowerShell 5.1 isso transforma qualquer saída em stderr
# de programas nativos (avisos de download do rembg/pip) em erro fatal. Checamos $LASTEXITCODE.
$aqui = $PSScriptRoot
$venv = Join-Path $aqui '.venv'
$py = Join-Path $venv 'Scripts\python.exe'

if (-not (Test-Path $py)) {
    Write-Host 'Criando venv em scripts\hero\.venv...'
    py -3.13 -m venv $venv
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar o venv (precisa do Python 3.13 e do launcher py).' }
}

& $py -m pip install --quiet --upgrade pip
& $py -m pip install --quiet `
    --index-url https://download.pytorch.org/whl/cpu `
    --extra-index-url https://pypi.org/simple `
    -r (Join-Path $aqui 'requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar as dependências.' }

& $py (Join-Path $aqui 'preparar.py') @args
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar os assets.' }
