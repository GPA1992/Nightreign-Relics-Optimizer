param(
    [ValidateRange(1024, 65515)] [int] $Port = 3000,
    [switch] $NoBrowser,
    # Modo desenvolvimento (recarrega ao editar o codigo, mas e bem mais lento).
    [switch] $Dev
)

$ErrorActionPreference = 'Stop'
$appDir = Join-Path $PSScriptRoot 'nr-opt'

foreach ($required in @('package.json', 'package-lock.json')) {
    if (-not (Test-Path -LiteralPath (Join-Path $appDir $required) -PathType Leaf)) {
        throw "Nao encontrei nr-opt/$required. Extraia o ZIP inteiro e abra Iniciar-Nightreign.cmd na pasta extraida."
    }
}

function Get-CompatibleNode {
    $command = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($command) {
        $major = & $command.Source -p "process.versions.node.split('.')[0]"
        if ($LASTEXITCODE -eq 0 -and [int] $major -ge 22) { return $command }
    }
}

$node = Get-CompatibleNode
if (-not $node) {
    $winget = Get-Command winget.exe -ErrorAction SilentlyContinue
    if (-not $winget) { throw 'Instale o Node.js LTS em https://nodejs.org/ ou habilite o WinGet pelo App Installer do Windows.' }
    Write-Host 'Instalando o Node.js LTS pelo WinGet...'
    & $winget.Source install --id OpenJS.NodeJS.LTS --exact --source winget
    if ($LASTEXITCODE -ne 0) { throw 'O WinGet nao instalou o Node.js. Veja a mensagem acima.' }
    $env:Path = @([Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User'), $env:Path) -join ';'
    $node = Get-CompatibleNode
    if (-not $node) { throw 'O Node.js foi instalado, mas ainda nao esta no PATH. Feche esta janela e execute o script novamente.' }
}

$npm = Join-Path (Split-Path $node.Source) 'npm.cmd'
if (-not (Test-Path -LiteralPath $npm)) { throw 'npm.cmd nao encontrado. Reinstale o Node.js LTS com npm.' }

Push-Location -LiteralPath $appDir
$browserJob = $null
try {
    $lockHash = (Get-FileHash -LiteralPath 'package-lock.json').Hash
    $stamp = 'node_modules/.nightreign-lock'
    $next = 'node_modules/next/dist/bin/next'
    if (-not (Test-Path -LiteralPath $next) -or -not (Test-Path -LiteralPath $stamp) -or (Get-Content -LiteralPath $stamp) -ne $lockHash) {
        Write-Host 'Instalando as dependencias do app...'
        & $npm ci --include=dev --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar as dependencias com npm ci.' }
        Set-Content -LiteralPath $stamp -Value $lockHash -Encoding ASCII
    }

    if (-not $Dev) {
        # Versao otimizada: compila uma vez e so recompila quando o codigo muda.
        $sources = @('app', 'components', 'lib', 'public') |
            Where-Object { Test-Path -LiteralPath $_ } |
            ForEach-Object { Get-ChildItem -LiteralPath $_ -Recurse -File } |
            Sort-Object FullName |
            ForEach-Object { "$($_.FullName)|$($_.Length)|$($_.LastWriteTimeUtc.Ticks)" }
        $sources += @('data/optimizer.json', 'next.config.ts', 'tsconfig.json', 'package-lock.json', 'postcss.config.mjs') |
            Where-Object { Test-Path -LiteralPath $_ } |
            ForEach-Object { (Get-FileHash -LiteralPath $_).Hash }
        $sha = [Security.Cryptography.SHA256]::Create()
        $buildHash = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes(($sources -join "`n")))).Replace('-', '')
        $buildStamp = '.next/.nightreign-build'
        if (-not (Test-Path -LiteralPath '.next/BUILD_ID') -or -not (Test-Path -LiteralPath $buildStamp) -or (Get-Content -LiteralPath $buildStamp) -ne $buildHash) {
            Write-Host 'Compilando a versao otimizada do app (so na primeira vez ou depois de atualizar)...'
            & $node.Source $next build
            if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o app. Veja a mensagem acima ou rode com -Dev.' }
            Set-Content -LiteralPath $buildStamp -Value $buildHash -Encoding ASCII
        }
    }

    $availablePort = $null
    for ($candidate = $Port; $candidate -lt $Port + 20; $candidate++) {
        $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $candidate)
        try {
            $listener.Start()
            $availablePort = $candidate
            break
        } catch [Net.Sockets.SocketException] {
            # A porta esta ocupada. Tenta a seguinte.
        } finally {
            $listener.Stop()
        }
    }
    if ($null -eq $availablePort) { throw "Nenhuma porta livre entre $Port e $($Port + 19). Execute novamente com -Port 4000." }

    $url = "http://localhost:$availablePort"
    $env:NR_OPT_LOCAL_IMPORT = '1'
    Write-Host "Iniciando em $url. Mantenha esta janela aberta. Ctrl+C encerra o servidor."

    if (-not $NoBrowser) {
        $browserJob = Start-Job -ArgumentList $url, "http://127.0.0.1:$availablePort" -ScriptBlock {
            param($LocalUrl, $ProbeUrl)
            $deadline = (Get-Date).AddMinutes(2)
            while ((Get-Date) -lt $deadline) {
                try {
                    $probe = Invoke-WebRequest -Uri "$ProbeUrl/" -UseBasicParsing -TimeoutSec 5 -ErrorAction Stop
                    if ($probe.StatusCode -eq 200) {
                        Start-Process $LocalUrl
                        return
                    }
                } catch {
                    Start-Sleep -Seconds 1
                }
            }
        }
    }
    $command = if ($Dev) { 'dev' } else { 'start' }
    & $node.Source $next $command --hostname 127.0.0.1 --port $availablePort
    if ($LASTEXITCODE -ne 0) { throw 'O servidor Next.js foi encerrado. Veja a mensagem acima.' }
} finally {
    if ($browserJob) { Remove-Job -Job $browserJob -Force -ErrorAction SilentlyContinue }
    Pop-Location
}
