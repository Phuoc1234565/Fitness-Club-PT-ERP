param(
    [string]$Revision = 'HEAD',
    [switch]$Offline
)

$ErrorActionPreference = 'Stop'
$sha = git rev-parse --verify --end-of-options "$Revision^{commit}"
if ($LASTEXITCODE -ne 0) { throw 'Unknown Git revision' }
$run = Join-Path ([IO.Path]::GetTempPath()) ("nhip-showcase-" + [guid]::NewGuid().ToString('N'))
$source = Join-Path $run 'source'
$candidate = Join-Path $run $sha
New-Item -ItemType Directory -Path $source | Out-Null
git archive --format=tar --output="$run/source.tar" $sha
if ($LASTEXITCODE -ne 0) { throw 'git archive failed' }
tar -xf "$run/source.tar" -C $source
if ($LASTEXITCODE -ne 0) { throw 'Could not extract source' }

Push-Location -LiteralPath $source
try {
    $install = @('ci', '--ignore-scripts', '--workspace', '@club/web')
    if ($Offline) { $install += '--offline' }
    & npm.cmd @install
    if ($LASTEXITCODE -ne 0) { throw 'Frontend install failed' }
    npm.cmd run build:showcase
    if ($LASTEXITCODE -ne 0) { throw 'Static build failed' }

    # Install the root Playwright runner only after the independent frontend build.
    & npm.cmd @install --include-workspace-root
    if ($LASTEXITCODE -ne 0) { throw 'Playwright install failed' }
    npm.cmd run test:showcase
    if ($LASTEXITCODE -ne 0) { throw 'Static acceptance failed' }

    $dist = (Resolve-Path 'apps/web/showcase/dist').Path
    $manifest = foreach ($file in Get-ChildItem -LiteralPath $dist -Recurse -File -Force) {
        $name = $file.FullName.Substring($dist.Length + 1).Replace('\', '/')
        if ($name -cnotmatch '^(index\.html|assets/(index-[\w-]+\.(js|css)|favicon-[\w-]+\.svg))$') {
            throw "Unexpected release file: $name"
        }
        $contents = [IO.File]::ReadAllText($file.FullName)
        if ($contents -match 'sourceMappingURL|/api/v1|/api/socket\.io|@invite\.example|@club\.example|club_refresh|postgres(?:ql)?://|BEGIN [A-Z ]*PRIVATE KEY|DATABASE_URL|INVITE_\w+_PASSWORD|@prisma/client|@nestjs/') {
            throw "Private or backend reference in $name"
        }
        (Get-FileHash -Algorithm SHA256 -LiteralPath $file.FullName).Hash.ToLowerInvariant() + '  ' + $name
    }
    if (@($manifest).Count -ne 4) { throw 'Expected HTML, CSS, JS and favicon' }
    New-Item -ItemType Directory -Path $candidate | Out-Null
    Copy-Item -LiteralPath $dist -Destination "$candidate/site" -Recurse
    $manifest | Sort-Object | Set-Content -Encoding ascii -LiteralPath "$candidate/SHA256SUMS"
    @("Git $sha", "UTC $([DateTime]::UtcNow.ToString('o'))", "Node $(node --version), npm $(npm.cmd --version)",
      'Static build and Playwright root/subdirectory passed on Windows.',
      'Reviewed file types and scanned for source maps, private configuration and server references.') |
        Set-Content -Encoding utf8 -LiteralPath "$candidate/acceptance.txt"
    Write-Output "Candidate: $candidate"
} finally {
    Pop-Location
}
