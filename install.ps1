# Installs the movie-library skill for Claude Code into %USERPROFILE%\.claude\skills\movie-library
#   irm https://raw.githubusercontent.com/Abdullah-Alsayed/movie-library-skill/main/install.ps1 | iex
$ErrorActionPreference = 'Stop'
$repo = 'Abdullah-Alsayed/movie-library-skill'
$dest = Join-Path $HOME '.claude\skills\movie-library'
$tmp  = Join-Path $env:TEMP ('movie-library-' + [guid]::NewGuid())

New-Item -ItemType Directory $tmp | Out-Null
try {
  Write-Host 'Downloading movie-library skill...'
  Invoke-WebRequest "https://github.com/$repo/archive/refs/heads/main.zip" -OutFile "$tmp\skill.zip" -UseBasicParsing
  Expand-Archive "$tmp\skill.zip" $tmp
  $src = Join-Path (Get-ChildItem $tmp -Directory | Select-Object -First 1).FullName 'skills\movie-library'
  if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }  # update = replace the old copy of the skill
  New-Item -ItemType Directory (Split-Path $dest) -Force | Out-Null
  Copy-Item $src $dest -Recurse
} finally {
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host ''
Write-Host "Installed to $dest" -ForegroundColor Green
Write-Host 'Now open Claude Code and type:  /movie-library'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'Note: Node.js is not installed yet - get the LTS version from https://nodejs.org' -ForegroundColor Yellow
}
