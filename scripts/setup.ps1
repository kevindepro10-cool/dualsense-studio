param([switch]$InstallOnly)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
# Prefer modules belonging to this PowerShell, even when launched from PowerShell 7.
$env:PSModulePath = (Join-Path $PSHOME 'Modules') + ';' + $env:PSModulePath
$projectRoot = Split-Path -Parent $PSScriptRoot
$runtimeRoot = Join-Path $projectRoot '.runtime'
$localNodeRoot = Join-Path $runtimeRoot 'node'

function Test-NodeVersion {
    param([version]$Version)
    # Supported by this project's Vite version: ^20.19.0 || >=22.12.0.
    return (($Version.Major -eq 20 -and $Version -ge [version]'20.19.0') -or
        $Version -ge [version]'22.12.0')
}

function Test-NodeRuntime {
    param([string]$NodePath)
    if (-not (Test-Path -LiteralPath $NodePath -PathType Leaf)) { return $false }
    $npmPath = Join-Path (Split-Path -Parent $NodePath) 'npm.cmd'
    if (-not (Test-Path -LiteralPath $npmPath -PathType Leaf)) { return $false }
    try {
        $nodeVersion = & $NodePath --version 2>$null
        if ($LASTEXITCODE -ne 0) { return $false }
        return (Test-NodeVersion ([version]$nodeVersion.Trim().TrimStart('v')))
    } catch {
        return $false
    }
}

function Assert-RuntimeChild {
    param([string]$Path)
    $root = [IO.Path]::GetFullPath($runtimeRoot) + [IO.Path]::DirectorySeparatorChar
    $target = [IO.Path]::GetFullPath($Path)
    if (-not $target.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Invalid destination path for the local Node.js installation.'
    }
}

function Install-LocalNode {
    $processor = $env:PROCESSOR_ARCHITEW6432
    if (-not $processor) { $processor = $env:PROCESSOR_ARCHITECTURE }
    switch ($processor) {
        'AMD64' { $architecture = 'x64' }
        'ARM64' { $architecture = 'arm64' }
        default { throw 'Automatic installation requires 64-bit Windows (x64 or ARM64).' }
    }

    Write-Host 'Downloading a compatible Node.js LTS version from nodejs.org ...'
    Write-Host 'Node.js will be installed only in this project. No administrator privileges are required.'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $releases = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json'
    $release = $releases | Where-Object {
        $_.lts -and ($_.files -contains ('win-' + $architecture + '-zip')) -and
        (Test-NodeVersion ([version]$_.version.TrimStart('v')))
    } | Sort-Object { [version]$_.version.TrimStart('v') } -Descending | Select-Object -First 1
    if (-not $release) { throw 'No compatible Node.js LTS version was found.' }

    $archiveName = 'node-' + $release.version + '-win-' + $architecture + '.zip'
    $downloadUrl = 'https://nodejs.org/dist/' + $release.version + '/'
    $stagingRoot = Join-Path $runtimeRoot ('download-' + [guid]::NewGuid().ToString('N'))
    Assert-RuntimeChild $stagingRoot
    New-Item -ItemType Directory -Path $stagingRoot -Force | Out-Null
    try {
        $checksumPath = Join-Path $stagingRoot 'SHASUMS256.txt'
        $archivePath = Join-Path $stagingRoot $archiveName
        Invoke-WebRequest -UseBasicParsing -Uri ($downloadUrl + 'SHASUMS256.txt') -OutFile $checksumPath
        $pattern = '(?m)^([a-fA-F0-9]{64})\s+' + [regex]::Escape($archiveName) + '\r?$'
        $checksum = [regex]::Match((Get-Content -LiteralPath $checksumPath -Raw), $pattern)
        if (-not $checksum.Success) { throw 'The official SHA256 checksum is missing.' }

        Invoke-WebRequest -UseBasicParsing -Uri ($downloadUrl + $archiveName) -OutFile $archivePath
        $actualHash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash
        if ($actualHash -ne $checksum.Groups[1].Value) {
            throw 'The Node.js download is corrupted (SHA256 checksum mismatch).'
        }
        Expand-Archive -LiteralPath $archivePath -DestinationPath $stagingRoot
        $extractedRoot = Join-Path $stagingRoot ([IO.Path]::GetFileNameWithoutExtension($archiveName))
        $extractedNode = Join-Path $extractedRoot 'node.exe'
        if (-not (Test-NodeRuntime $extractedNode)) { throw 'The downloaded Node.js version could not be started.' }

        Assert-RuntimeChild $localNodeRoot
        Assert-RuntimeChild $extractedRoot
        if (Test-Path -LiteralPath $localNodeRoot) { Remove-Item -LiteralPath $localNodeRoot -Recurse -Force }
        Move-Item -LiteralPath $extractedRoot -Destination $localNodeRoot
    } finally {
        Assert-RuntimeChild $stagingRoot
        if (Test-Path -LiteralPath $stagingRoot) { Remove-Item -LiteralPath $stagingRoot -Recurse -Force }
    }
    return (Join-Path $localNodeRoot 'node.exe')
}

function Get-DependencyHash {
    $manifest = Join-Path $projectRoot 'package.json'
    $lockfile = Join-Path $projectRoot 'package-lock.json'
    $hash = (Get-FileHash -LiteralPath $manifest -Algorithm SHA256).Hash
    if (Test-Path -LiteralPath $lockfile) {
        $hash += (Get-FileHash -LiteralPath $lockfile -Algorithm SHA256).Hash
    }
    return $hash
}

try {
    Set-Location -LiteralPath $projectRoot
    if (-not (Test-Path -LiteralPath 'package.json')) { throw 'package.json is missing. Please extract the entire project.' }
    Write-Host ''
    Write-Host 'DualSense 3D Studio - Setup and Startup' -ForegroundColor Cyan
    Write-Host ''
    Write-Host '[1/3] Checking Node.js ...'
    $nodePath = Join-Path $localNodeRoot 'node.exe'
    if (-not (Test-NodeRuntime $nodePath)) {
        $installedNode = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($installedNode -and (Test-NodeRuntime $installedNode.Source)) {
            $nodePath = $installedNode.Source
        } else {
            $nodePath = Install-LocalNode
        }
    }
    $nodeDirectory = Split-Path -Parent $nodePath
    $env:PATH = $nodeDirectory + ';' + $env:PATH
    $npmPath = Join-Path $nodeDirectory 'npm.cmd'
    $nodeVersion = & $nodePath --version
    if ($LASTEXITCODE -ne 0) { throw 'Node.js could not be started.' }
    $nodePlatform = & $nodePath -p "process.platform + '-' + process.arch"
    if ($LASTEXITCODE -ne 0) { throw 'The Node.js architecture could not be determined.' }
    Write-Host ('Node.js ' + $nodeVersion + ' (' + $nodePlatform + ') is ready.')

    Write-Host '[2/3] Checking project dependencies ...'
    New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
    $statePath = Join-Path $runtimeRoot 'install-state.txt'
    $installKey = $nodeVersion + '|' + $nodePlatform + '|' + (Get-DependencyHash)
    $dependenciesReady = (Test-Path -LiteralPath 'node_modules\.bin\vite.cmd') -and
        (Test-Path -LiteralPath 'node_modules\three\package.json') -and
        (Test-Path -LiteralPath $statePath)
    if ($dependenciesReady) {
        $dependenciesReady = (Get-Content -LiteralPath $statePath -Raw).Trim() -eq $installKey
    }
    if (-not $dependenciesReady) {
        if (Test-Path -LiteralPath $statePath) { Remove-Item -LiteralPath $statePath -Force }
        Write-Host 'Installing project packages. An internet connection is required for the first setup ...'
        if (Test-Path -LiteralPath 'package-lock.json') {
            & $npmPath ci --include=dev --no-audit --no-fund
        } else {
            & $npmPath install --include=dev --no-audit --no-fund
        }
        if ($LASTEXITCODE -ne 0) { throw 'Package installation failed. Please check your internet connection and the npm message.' }
        if (-not (Test-Path -LiteralPath 'node_modules\.bin\vite.cmd')) { throw 'Vite is missing after package installation.' }
        $installKey = $nodeVersion + '|' + $nodePlatform + '|' + (Get-DependencyHash)
        Set-Content -LiteralPath $statePath -Value $installKey -Encoding ASCII
    } else {
        Write-Host 'All project packages are already installed.'
    }

    if ($InstallOnly) {
        Write-Host '[3/3] Setup complete.' -ForegroundColor Green
        exit 0
    }
    Write-Host '[3/3] Starting the website and opening your browser ...' -ForegroundColor Green
    Write-Host 'Keep this window open. To stop the server, close this window or press Ctrl+C.'
    Write-Host ''
    & $npmPath run dev -- --open
    if ($LASTEXITCODE -ne 0) { throw 'The local web server could not be started.' }
    exit 0
} catch {
    Write-Host ''
    Write-Host ('Error: ' + $_.Exception.Message) -ForegroundColor Red
    exit 1
}
