# installs the workflow into $HOME\.claude on windows (powershell 5.1 or 7), and updates it.
#
#   powershell -ExecutionPolicy Bypass -File install.ps1            asks before anything optional
#   -Yes              defaults, no questions: rules, skills, the tools. nothing optional
#   -WithPstack       also install the pstack plugin (needs the claude cli)
#   -WithBrain        also install /brain, /dream and create ~\vault from brain-template
#   -WithPermissions  also make claude code ask before every push, merge, pr, release and deploy command
#   -Gitignore        also add the per repo notes files to your global gitignore
#   -WithShadowCheck  also add the session start hook that says when a built-in command hides one of your skills (needs node)
#   -WithHooks        the node_modules hook is a bash script: not installed on windows, it is named as skipped. use wsl and install.sh
#   an agent (no console) gets no prompts: pass every switch you want.
#   -Force            replace files you edited too (your copy goes to ~\.claude\workflow-backups\)
#   -DryRun           print what would happen, change nothing
#   -Status           what is installed, what is behind, what you edited. changes nothing
#   -Uninstall        move every file it installed and you did not edit to workflow-backups\
#
# run it again to update. a file you did not touch is replaced, a file you edited is kept and named.
# your own settings live in ~\.claude\RULES.local.md, which is created once and never written again.
# it never deletes (old copies are moved to workflow-backups\), never touches git history, never pushes.
[CmdletBinding()]
param([switch]$Yes, [switch]$Force, [switch]$DryRun, [switch]$Status, [switch]$Uninstall,
      [switch]$WithPstack, [switch]$WithBrain, [switch]$WithPermissions, [switch]$WithHooks, [switch]$WithShadowCheck, [switch]$Gitignore)
$ErrorActionPreference = 'Stop'

$RepoUrl = if ($env:WORKFLOW_REPO) { $env:WORKFLOW_REPO } else { 'https://github.com/gntrs/agentic-engineering-workflow.git' }
# WORKFLOW_HOME is for the tests: it stands in for the home folder
$Root = if ($env:WORKFLOW_HOME) { $env:WORKFLOW_HOME } else { $HOME }
$Src = $PSScriptRoot
if (-not $Src -or -not (Test-Path (Join-Path $Src 'rules/RULES.md')) -or -not (Test-Path (Join-Path $Src 'SETUP.md'))) {
  $Src = Join-Path $Root '.claude/workflow'
  if (Test-Path (Join-Path $Src '.git')) {
    git -C $Src pull -q --ff-only
    if ($LASTEXITCODE -ne 0) { Write-Host "could not update $Src (git pull failed), using the copy that is there" }
  } else { git clone -q --depth 1 $RepoUrl $Src }
}

# run from the clone the one line install made: get the newest version first, then start over from it.
# a clone anywhere else (a fork, a checkout you are working in) is used as it is
$MainVersion = ''
$Managed = Join-Path $Root '.claude/workflow'
if ((Test-Path (Join-Path $Src '.git')) -and -not $env:WORKFLOW_PULLED -and ((Resolve-Path $Src).Path -eq (Resolve-Path $Managed -ErrorAction SilentlyContinue).Path)) {
  if (-not $Status -and -not $Uninstall -and -not $DryRun) {
    git -C $Src pull -q --ff-only
    if ($LASTEXITCODE -eq 0) {
      $env:WORKFLOW_PULLED = '1'
      & (Join-Path $Src 'install.ps1') @PSBoundParameters
      exit $LASTEXITCODE
    }
    Write-Host "could not update $Src (git pull failed), using the copy that is there"
  } else {
    git -C $Src fetch -q 2>$null
    if ($LASTEXITCODE -eq 0) { $MainVersion = (git -C $Src show '@{u}:VERSION' 2>$null | Out-String).Trim() }
  }
}

# what gets installed: one list, setup/files.txt, read by both installers and the tests
$ListFile = Join-Path $Src 'setup/files.txt'
if (-not (Test-Path $ListFile)) {
  # a clone from before the list: its own installer matches its own files
  $own = Join-Path $Src 'install.ps1'
  if ((Test-Path $own) -and -not $env:WORKFLOW_NO_LIST) { $env:WORKFLOW_NO_LIST = '1'; & $own @PSBoundParameters; exit $LASTEXITCODE }
  Write-Host "no $ListFile, so the source is incomplete. update it (git -C `"$Src`" pull) or clone it again"; exit 1
}
# one entry a line, <kind> <name> [<more>], a # line is a comment
$List = @(foreach ($line in (Get-Content $ListFile -Encoding UTF8)) {
  $w = @($line.Trim() -split '\s+')
  if ($w.Count -ge 2 -and -not $w[0].StartsWith('#')) { [pscustomobject]@{ Kind = $w[0]; Name = $w[1]; More = $(if ($w.Count -ge 3) { $w[2] } else { '' }) } }
})
function Names($kind) { return @($List | Where-Object { $_.Kind -eq $kind } | ForEach-Object { $_.Name }) }
$Skills = Names 'skill'
$Optional = @($List | Where-Object { $_.Kind -eq 'skill' -and $_.More -eq 'optional' } | ForEach-Object { $_.Name })
$Tools = Names 'tool'
$PstackFiles = Names 'pstack'
$PstackOnce = Names 'pstack-once'
$Notes = Names 'notes'
$Retired = Names 'retired'
# skills we renamed, old = new
$Renamed = [ordered]@{}; foreach ($e in @($List | Where-Object { $_.Kind -eq 'renamed' })) { $Renamed[$e.Name] = $e.More }

$Claude = Join-Path $Root '.claude'
$Manifest = Join-Path $Claude 'workflow-manifest'
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$Backup = Join-Path (Join-Path $Claude 'workflow-backups') $Stamp
$VersionFile = Join-Path $Src 'VERSION'
$Version = if (Test-Path $VersionFile) { (Get-Content $VersionFile -TotalCount 1 -Encoding UTF8).Trim() } else { 'unknown' }
$script:Did = @(); $script:Skipped = @(); $script:Moved = @()
$script:NewMan = [ordered]@{}

# the manifest and the known hashes, read once
$script:Recorded = [ordered]@{}; $script:Had = ''
if (Test-Path $Manifest) {
  foreach ($line in Get-Content $Manifest -Encoding UTF8) {
    if ($line -match '^# workflow (.+)$') { if (-not $script:Had) { $script:Had = $Matches[1].Trim() }; continue }
    if ($line -match '^#' -or -not $line.Trim()) { continue }
    $parts = $line -split '\s+', 2
    if ($parts.Count -eq 2) { $script:Recorded[$parts[1].Trim()] = $parts[0] }
  }
}
$Known = @{}
$knownFile = Join-Path $Src 'setup/known-hashes.txt'
if (Test-Path $knownFile) { foreach ($k in Get-Content $knownFile) { if ($k.Trim()) { $Known[$k.Trim()] = $true } } }

function Ask($q) {
  if ($Yes) { return $true }
  if ([Console]::IsInputRedirected) { return $false }
  $r = Read-Host "$q [y/N]"; return ($r -eq 'y' -or $r -eq 'Y')
}
# -Yes never turns an optional part on
function Opt([bool]$flag, $q) { if ($flag) { return $true }; if ($Yes) { return $false }; return (Ask $q) }
# a file that cannot be read has no hash: '', and that is never one of ours
function Sha($path) { try { return (Get-FileHash -Algorithm SHA256 -LiteralPath $path -ErrorAction Stop).Hash.ToLower() } catch { return '' } }
function Dest($rel) { return (Join-Path $Claude $rel) }
# true when HASH is a copy we shipped at REL
function Ours($rel, $h) { return [bool]($h -and (($script:Recorded.Contains($rel) -and $script:Recorded[$rel] -eq $h) -or $Known.ContainsKey($h))) }
# new | same | clean (yours matches a copy we shipped) | edited
function State($srcFile, $rel) {
  $dest = Dest $rel
  if (-not (Test-Path -LiteralPath $dest)) { return 'new' }
  $h = Sha $dest
  if ($h -eq (Sha $srcFile)) { return 'same' }
  if (Ours $rel $h) { return 'clean' }
  return 'edited'
}
function Is-Link($item) { return [bool]($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) }
# true when REL or a folder above it inside ~\.claude is a link (your own copy, kept elsewhere)
function Linked($rel) {
  $p = $Claude
  foreach ($part in ($rel -split '/')) {
    $p = Join-Path $p $part
    if (Is-Link (Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue)) { return $true }
  }
  return $false
}
function Move-ToBackup($rel) {
  if ($DryRun) { return }
  $to = Join-Path $Backup $rel
  New-Item -ItemType Directory -Force -Path (Split-Path $to -Parent) | Out-Null
  Move-Item -LiteralPath (Dest $rel) -Destination $to -Force
}
# every file of a source file or folder as @{ Src; Rel }, rel always with forward slashes
function Pairs($src, $rel) {
  if (Test-Path -LiteralPath $src -PathType Container) {
    $base = (Resolve-Path -LiteralPath $src).Path.TrimEnd('\', '/')
    return @(Get-ChildItem -LiteralPath $src -Recurse -File | Where-Object { $_.Name -ne '.DS_Store' } | Sort-Object FullName | ForEach-Object {
      $sub = $_.FullName.Substring($base.Length + 1) -replace '\\', '/'
      @{ Src = $_.FullName; Rel = "$rel/$sub" }
    })
  }
  return @(@{ Src = $src; Rel = $rel })
}
# every file under a folder, relative with forward slashes, built from item names so a short (8.3) and a long form of the same path never disagree.
# a link is listed by its own name and never walked into: what it points at is not in the folder
function Rel-Files($dir, $prefix) {
  foreach ($i in @(Get-ChildItem -LiteralPath $dir -Force)) {
    if ($i.PSIsContainer -and -not (Is-Link $i)) { Rel-Files $i.FullName "$prefix$($i.Name)/" }
    elseif ($i.Name -ne '.DS_Store') { "$prefix$($i.Name)" }
  }
}
# a skill folder we renamed or retired goes out whole or stays whole: half a skill is a broken command
function Folder-Files($rel) {
  [string[]]$files = @(Rel-Files (Dest $rel) '')
  # byte order, like LC_ALL=C sort in install.sh, so both name the files the same way
  [Array]::Sort($files, [StringComparer]::Ordinal)
  return $files
}
# the ones that are not a copy we shipped: you edited or added them. a link is always yours
function Folder-Edits($rel, $files) {
  return @($files | Where-Object { (Linked "$rel/$_") -or -not (Ours "$rel/$_" (Sha (Dest "$rel/$_"))) })
}
# true when we installed any of it. a skill of your own that only has the name is not ours to call retired
function Folder-Shipped($rel, $files) {
  foreach ($f in $files) { if ($script:Recorded.Contains("$rel/$f") -or (Ours "$rel/$f" (Sha (Dest "$rel/$f")))) { return $true } }
  return $false
}
# every file to workflow-backups\
function Folder-Out($rel, $files) {
  $dir = Dest $rel
  foreach ($f in $files) { Move-ToBackup "$rel/$f" }
  # what is left is finder litter and empty folders: it goes too, so the folder is gone and the next run is quiet
  if (-not $DryRun) {
    Get-ChildItem -LiteralPath $dir -Recurse -File -Force -Filter '.DS_Store' | Remove-Item -Force
    @(Get-ChildItem -LiteralPath $dir -Recurse -Directory -Force) + @(Get-Item -LiteralPath $dir) | Sort-Object { $_.FullName.Length } -Descending | ForEach-Object {
      if (-not (Get-ChildItem -LiteralPath $_.FullName -Force)) { Remove-Item -LiteralPath $_.FullName }
    }
  }
}
# one skill folder or one file, all or nothing. a group with a file you edited is left alone and named, unless -Force or you say yes
function Install-Group($label, $src, $rel) {
  if (Linked $rel) { $script:Skipped += "${label}: a link to your own copy, left alone"; return }
  $pairs = Pairs $src $rel
  $edited = @($pairs | Where-Object { (State $_.Src $_.Rel) -eq 'edited' } | ForEach-Object { if ($_.Rel -eq $rel) { $_.Rel } else { $_.Rel.Substring($rel.Length + 1) } })
  if ($edited.Count) {
    $names = $edited -join ' '
    if (-not ($Force -or ((-not $Yes) -and (Ask "$label has your edits ($names). replace it? your copy goes to workflow-backups\")))) {
      $script:Skipped += "${label}: you edited $names. kept yours. -Force replaces it, your copy goes to workflow-backups\"
      return
    }
  }
  $changed = $false
  foreach ($p in $pairs) {
    $st = State $p.Src $p.Rel
    if ($st -eq 'edited') { Move-ToBackup $p.Rel; $script:Moved += $p.Rel }
    if ($st -ne 'same') {
      $changed = $true
      if (-not $DryRun) {
        $to = Dest $p.Rel
        New-Item -ItemType Directory -Force -Path (Split-Path $to -Parent) | Out-Null
        Copy-Item -LiteralPath $p.Src -Destination $to -Force
      }
    }
    $script:NewMan[$p.Rel] = Sha $p.Src
  }
  # a file we installed before that is gone from the source: move it out if you did not edit it
  if (Test-Path -LiteralPath $src -PathType Container) {
    $have = @{}; foreach ($p in $pairs) { $have[$p.Rel] = $true }
    foreach ($d in @($script:Recorded.Keys)) {
      if (-not $d.StartsWith("$rel/") -or $have.ContainsKey($d)) { continue }
      $f = Dest $d
      if ((Test-Path -LiteralPath $f) -and (Sha $f) -eq $script:Recorded[$d]) { Move-ToBackup $d; $script:Moved += "$d (gone from the source)"; $changed = $true }
    }
  }
  if ($changed) { $script:Did += $label }
}
function Write-Manifest {
  if ($DryRun) { return }
  $lines = @("# workflow $Version", '# files this installer put in ~/.claude and their sha256. it uses this to tell your edits from its own old copies. do not edit.')
  foreach ($k in $script:NewMan.Keys) { $lines += "$($script:NewMan[$k])  $k" }
  foreach ($k in $script:Recorded.Keys) {
    if ($script:NewMan.Contains($k)) { continue }
    if (Test-Path -LiteralPath (Dest $k)) { $lines += "$($script:Recorded[$k])  $k" }
  }
  [IO.File]::WriteAllText($Manifest, (($lines -join "`n") + "`n"))
}
# node writes a warning to stderr now and then. under Stop on powershell 5.1 that would end the script
function Run-Node {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $out = (& node @args 2>$null | Out-String).Trim() } finally { $ErrorActionPreference = $old }
  return $out
}
function Settings-Merge($label, $frag, $set) {
  $settings = Join-Path $Claude 'settings.json'
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { $script:Skipped += "${label}: needs node to merge settings.json. add the block in $frag by hand"; return }
  $helper = Join-Path $Src 'setup/merge-settings.mjs'
  $extra = @(); if ($set) { $extra = @('--set', $set) }
  $need = Run-Node $helper $settings $frag --check @extra
  if ($LASTEXITCODE -ne 0) { $script:Skipped += "${label}: $need"; return }
  if ($need -eq 'same') { return }
  if (-not $DryRun) {
    if (Test-Path $settings) { New-Item -ItemType Directory -Force -Path $Backup | Out-Null; Copy-Item $settings (Join-Path $Backup 'settings.json') -Force }
    Run-Node $helper $settings $frag @extra | Out-Null
  }
  $script:Did += $label
}
# every @{ Src; Rel } the installer keeps up to date and that is installed here
function Groups {
  $all = @(@{ Src = (Join-Path $Src 'rules/RULES.md'); Rel = 'RULES.md' })
  foreach ($name in $Skills) {
    if (Test-Path (Dest "skills/$name")) { $all += Pairs (Join-Path $Src "skills/$name") "skills/$name" }
  }
  foreach ($t in $Tools) { $all += @{ Src = (Join-Path $Src "tools/$t"); Rel = "tools/$t" } }
  if (Test-Path (Dest 'skills/pstack')) { foreach ($f in $PstackFiles) { $all += @{ Src = (Join-Path $Src "pstack/$f"); Rel = "skills/pstack/$f" } } }
  return $all
}
function Read-Lines($path) { if (Test-Path $path) { return @(Get-Content $path -Encoding UTF8) } else { return @() } }

# ---- status: read only
if ($Status) {
  $haveText = if ($script:Had) { $script:Had } else { 'none recorded (never installed, or installed before updates were tracked)' }
  Write-Host "installed: $haveText"
  Write-Host "source:    $Version, $Src"
  if ($MainVersion) { Write-Host ("main:      $MainVersion" + $(if ($MainVersion -ne $Version) { ', newer than the source here. the installer pulls it' } else { '' })) }
  $behind = 0; $editedCount = 0
  if (Test-Path $Claude) {
    foreach ($p in (Groups)) {
      if (-not (Test-Path -LiteralPath (Dest $p.Rel))) { if ($p.Rel.StartsWith('skills/')) { $behind++ }; continue }
      if (Linked $p.Rel) { continue }
      switch (State $p.Src $p.Rel) {
        'clean' { $behind++ }
        'edited' { $editedCount++; Write-Host "edited:    $($p.Rel)" }
      }
    }
  }
  foreach ($old in @($Renamed.Keys)) {
    if (Test-Path -LiteralPath (Dest "skills/$old") -PathType Container) { Write-Host "renamed:   skills/$old is skills/$($Renamed[$old]) now. the installer moves the old folder out unless you edited it" }
  }
  foreach ($rel in $Retired) {
    if (-not (Test-Path -LiteralPath (Dest $rel))) { continue }
    if ((Test-Path -LiteralPath (Dest $rel) -PathType Container) -and -not (Folder-Shipped $rel @(Folder-Files $rel))) { continue }
    Write-Host "retired:   $rel is no longer shipped. the installer moves it out unless you edited it"
  }
  Write-Host "$behind files behind the source, $editedCount edited by you. run the installer to update the ones you did not edit."
  exit 0
}

# ---- uninstall: moves, never deletes
if ($Uninstall) {
  if (-not (Test-Path $Manifest)) { Write-Host "nothing to uninstall: there is no $Manifest, so nothing here is tracked as installed."; exit 1 }
  $kept = @(); $n = 0
  foreach ($d in @($script:Recorded.Keys)) {
    $f = Dest $d
    if (-not (Test-Path -LiteralPath $f)) { continue }
    if (Linked $d) { $kept += "$d (a link to your own copy)" }
    elseif ((Sha $f) -eq $script:Recorded[$d]) { $n++; Move-ToBackup $d }
    else { $kept += $d }
  }
  if (-not $DryRun) {
    # the shadow check's tool is gone: take its session start hook out of settings.json too
    $tool = (Dest 'tools/shadow-check.mjs') -replace '\\', '/'
    $settings = Join-Path $Claude 'settings.json'
    if (-not (Test-Path -LiteralPath $tool) -and (Test-Path $settings) -and (Get-Command node -ErrorAction SilentlyContinue)) {
      $helper = Join-Path $Src 'setup/merge-settings.mjs'; $frag = Join-Path $Src 'setup/shadow-hook.json'
      if ((Run-Node $helper $settings $frag --remove --check --set "__TOOL__=$tool") -eq 'changed') {
        New-Item -ItemType Directory -Force -Path $Backup | Out-Null
        Copy-Item $settings (Join-Path $Backup 'settings.json') -Force
        Run-Node $helper $settings $frag --remove --set "__TOOL__=$tool" | Out-Null
      }
    }
    foreach ($dir in 'skills','tools','hooks') {
      $full = Join-Path $Claude $dir
      if (-not (Test-Path $full)) { continue }
      @(Get-ChildItem $full -Recurse -Directory) + @(Get-Item $full) | Sort-Object { $_.FullName.Length } -Descending | ForEach-Object {
        if (-not (Get-ChildItem -LiteralPath $_.FullName -Force)) { Remove-Item -LiteralPath $_.FullName }
      }
    }
    New-Item -ItemType Directory -Force -Path $Backup | Out-Null
    $cm = Join-Path $Claude 'CLAUDE.md'
    if (Test-Path $cm) {
      Copy-Item $cm (Join-Path $Backup 'CLAUDE.md') -Force
      $keep = @(Read-Lines $cm | Where-Object { $_ -ne '@RULES.md' -and $_ -ne '@RULES.local.md' })
      if (@($keep | Where-Object { $_.Trim() }).Count) { [IO.File]::WriteAllText($cm, (($keep -join "`n") + "`n")) } else { Remove-Item -LiteralPath $cm }
    }
    Move-Item -LiteralPath $Manifest -Destination (Join-Path $Backup 'workflow-manifest') -Force
  }
  Write-Host ""
  if ($DryRun) { Write-Host "would move $n files to workflow-backups\ and take the two import lines out of CLAUDE.md. nothing changed." }
  else { Write-Host "uninstalled. the $n files it moved are in $Backup" }
  foreach ($k in $kept) { Write-Host "kept, you edited it: $k" }
  Write-Host "left alone: RULES.local.md (yours), the ask list in settings.json, skills/pstack/models.md, ~\vault, the pstack plugin (claude plugin uninstall pstack@open-pstack)."
  exit 0
}

# ---- install or update
$Pstack = Opt $WithPstack 'install pstack, the plugin cook runs on (recommended)?'
$Brain = Opt $WithBrain 'install the brain (a notes vault at ~\vault, /brain and /dream)?'
$Perms = Opt $WithPermissions 'make claude code ask before every push, merge, pr, release and deploy command (recommended)?'
$Shadow = Opt $WithShadowCheck 'add the session start hook that says when a claude code built-in command hides one of your skills (recommended)?'
$Ignore = Opt $Gitignore 'add the per repo notes files (.claude/CLAUDE.md, log.md, tbd.md, plans/ ...) to your global gitignore?'

if (-not $DryRun) { New-Item -ItemType Directory -Force -Path (Join-Path $Claude 'skills'), (Join-Path $Claude 'tools') | Out-Null }

# 0. older versions left <name>.bak-<date> copies inside skills\, where they can load as a second skill. move them out
foreach ($n in @($Skills) + @($Renamed.Keys)) {
  Get-ChildItem (Join-Path $Claude 'skills') -Filter "$n.bak-*" -ErrorAction SilentlyContinue | ForEach-Object {
    Move-ToBackup "skills/$($_.Name)"; $script:Moved += "skills/$($_.Name) (an old backup)"
  }
}
Get-ChildItem $Claude -Filter 'RULES.md.bak-*' -File -ErrorAction SilentlyContinue | ForEach-Object {
  Move-ToBackup $_.Name; $script:Moved += "$($_.Name) (an old backup)"
}

# 1. rules. yours to read, not to edit: what is personal goes in RULES.local.md
Install-Group 'RULES.md' (Join-Path $Src 'rules/RULES.md') 'RULES.md'
if (-not (Test-Path (Dest 'RULES.local.md'))) {
  if ($DryRun) { Write-Host 'would: create RULES.local.md' } else { Copy-Item (Join-Path $Src 'setup/RULES.local.md') (Dest 'RULES.local.md') }
  $script:Did += 'RULES.local.md (yours from now on)'
}

# 2. the import lines, appended, never replacing anything
$cm = Join-Path $Claude 'CLAUDE.md'
foreach ($line in '@RULES.md', '@RULES.local.md') {
  $has = @(Read-Lines $cm | Where-Object { $_ -eq $line }).Count -gt 0
  if ($has) { continue }
  if ($DryRun) { Write-Host "would: append '$line' to $cm" }
  else {
    # a fresh file gets the line alone, an existing one gets it after a blank line
    $old = if (Test-Path $cm) { [IO.File]::ReadAllText($cm) } else { '' }
    if ($old.Length -gt 0 -and -not $old.EndsWith("`n")) { $old += "`n" }
    $lead = if ($old.Length -gt 0) { "`n" } else { '' }
    [IO.File]::WriteAllText($cm, "$old$lead$line`n")
  }
  $script:Did += "CLAUDE.md: $line"
}

# 3. skills
foreach ($name in $Skills) {
  if (($Optional -contains $name) -and -not $Brain -and -not (Test-Path (Dest "skills/$name"))) { continue }
  Install-Group "skills/$name" (Join-Path $Src "skills/$name") "skills/$name"
}

# 3b. a skill we renamed: the old folder is moved out when every file in it is one we shipped.
# a file you edited or added keeps the whole folder where it is, named, unless -Force or you say yes
foreach ($old in @($Renamed.Keys)) {
  $new = $Renamed[$old]; $rel = "skills/$old"; $dir = Dest $rel
  if (-not (Test-Path -LiteralPath $dir -PathType Container)) { continue }
  if (Linked $rel) { $script:Skipped += "${rel}: a link to your own copy, left alone. it is /$new now"; continue }
  $files = @(Folder-Files $rel); $edited = @(Folder-Edits $rel $files)
  if ($edited.Count) {
    $names = $edited -join ' '
    if (-not ($Force -or ((-not $Yes) -and (Ask "$rel has your edits ($names). it is /$new now. move it to workflow-backups\?")))) {
      if ($old -eq 'ship') {
        $script:Skipped += "${rel}: you edited $names. kept yours. it is /$new now and claude code has a built-in /$old, so yours does not load. your additions go in ~/.claude/RULES.local.md under ``before /preship:``, then -Force moves the old folder to workflow-backups\"
      } else {
        $script:Skipped += "${rel}: you edited $names. kept yours. it is /$new now and yours still loads beside it. your additions go in ~/.claude/RULES.local.md, then -Force moves the old folder to workflow-backups\"
      }
      continue
    }
  }
  Folder-Out $rel $files
  if ($files.Count) { $script:Moved += "$rel (renamed to skills/$new)" }
}

# 4. the size sweep probe, its runner, the brand check, the ref reader and its gate, the recorder, and the budget check
foreach ($t in $Tools) {
  Install-Group "tools/$t" (Join-Path $Src "tools/$t") "tools/$t"
}

# 4b. a file or a whole skill folder an older version installed and this one no longer ships: moved out when it is what we shipped,
# kept and named when you edited it. in a folder, one file you edited or added keeps all of it. a folder with nothing of ours in it is left alone
foreach ($rel in $Retired) {
  $f = Dest $rel
  if (-not (Test-Path -LiteralPath $f)) { continue }
  $isFolder = Test-Path -LiteralPath $f -PathType Container
  if ($isFolder) {
    $files = @(Folder-Files $rel)
    if (-not (Folder-Shipped $rel $files)) { continue }
  }
  if (Linked $rel) { $script:Skipped += "${rel}: retired, a link to your own copy, left alone"; continue }
  if ($isFolder) {
    $edited = @(Folder-Edits $rel $files); $names = $edited -join ' '
    if ($edited.Count -and -not ($Force -or ((-not $Yes) -and (Ask "$rel is no longer shipped and has your edits ($names). move it to workflow-backups\?")))) {
      $script:Skipped += "${rel}: retired, no longer shipped, but you edited $names. kept yours, the whole folder. -Force moves it to workflow-backups\"; continue
    }
    Folder-Out $rel $files
    $why = if ($edited.Count) { 'retired, your edits' } else { 'retired' }
    if ($files.Count) { $script:Moved += "$rel ($why)" }
    continue
  }
  $h = Sha $f
  if (Ours $rel $h) { $script:Moved += "$rel (retired)" }
  elseif ($Force -or ((-not $Yes) -and (Ask "$rel is no longer shipped and has your edits. move it to workflow-backups\?"))) { $script:Moved += "$rel (retired, your edits)" }
  else { $script:Skipped += "${rel}: retired, no longer shipped, but you edited it. kept yours. -Force moves it to workflow-backups\"; continue }
  Move-ToBackup $rel
  # the folders it leaves empty go too, never skills\, tools\ or hooks\ themselves
  $d = $rel.Substring(0, [Math]::Max(0, $rel.LastIndexOf('/')))
  while (-not $DryRun -and $d.Contains('/') -and (Test-Path -LiteralPath (Dest $d)) -and -not (Get-ChildItem -LiteralPath (Dest $d) -Force)) {
    Remove-Item -LiteralPath (Dest $d); $d = $d.Substring(0, $d.LastIndexOf('/'))
  }
}

# 5. optional: keep the per repo notes files out of every repo. exact paths, never all of .claude/
if ($Ignore -and (Get-Command git -ErrorAction SilentlyContinue)) {
  $gi = git config --global core.excludesFile
  if (-not $gi) {
    $gi = Join-Path $Root '.gitignore_global'
    if ($DryRun) { Write-Host 'would: set core.excludesFile' } else { git config --global core.excludesFile $gi }
  }
  $gi = $gi -replace '^~', $Root
  $have = Read-Lines $gi
  $missing = @($Notes | Where-Object { $have -notcontains $_ })
  if ($missing.Count) {
    if ($DryRun) { Write-Host "would: append notes files to $gi" } else { $old = if (Test-Path $gi) { [IO.File]::ReadAllText($gi) } else { '' }; $lead = if ($old.Length -gt 0 -and -not $old.EndsWith("`n")) { "`n" } else { '' }; [IO.File]::AppendAllText($gi, ($lead + ($missing -join "`n") + "`n")) }
    $script:Did += 'global gitignore: notes files'
  }
}

# 6. optional: ask before anything leaves. merged into settings.json, the old file goes to workflow-backups\
if ($Perms) { Settings-Merge 'settings.json: ask before push, merge, pr, release, deploy' (Join-Path $Src 'setup/permissions.json') }

# 7. the node_modules hook is a bash script
if ($WithHooks) { $script:Skipped += 'the node_modules hook: a bash script, not installed on windows. use wsl and install.sh for it' }

# 7b. optional: the shadow check at session start. a hook that already calls shadow-check.mjs (yours, by hand) counts as there
if ($Shadow) {
  $settings = Join-Path $Claude 'settings.json'
  $hasHook = $false
  if ((Test-Path $settings) -and (Get-Command node -ErrorAction SilentlyContinue)) { Run-Node (Join-Path $Src 'setup/merge-settings.mjs') $settings --has-hook shadow-check.mjs | Out-Null; $hasHook = ($LASTEXITCODE -eq 0) }
  if (-not $hasHook) {
    $tool = (Dest 'tools/shadow-check.mjs') -replace '\\', '/'
    Settings-Merge 'settings.json: the shadow check at session start' (Join-Path $Src 'setup/shadow-hook.json') "__TOOL__=$tool"
  }
}

# 8. optional: pstack
if ($Pstack -or (Test-Path (Dest 'skills/pstack'))) {
  foreach ($f in $PstackFiles) { Install-Group "skills/pstack/$f" (Join-Path $Src "pstack/$f") "skills/pstack/$f" }
  # models.md holds your model names: created once, never written again
  foreach ($f in $PstackOnce) {
    if (-not (Test-Path (Dest "skills/pstack/$f"))) {
      if (-not $DryRun) {
        New-Item -ItemType Directory -Force -Path (Dest 'skills/pstack') | Out-Null
        Copy-Item (Join-Path $Src "pstack/$f") (Dest "skills/pstack/$f")
      }
      $script:Did += "skills/pstack/$f (yours from now on)"
    }
  }
}
if ($Pstack) {
  if (Get-Command claude -ErrorAction SilentlyContinue) {
    if ($DryRun) { Write-Host 'would: install the pstack plugin' }
    else {
      # pstack/install.sh is the one source: the pin and the repo are read from it, the steps below mirror it (check.sh holds them in step)
      $pin = Join-Path $Src 'pstack/install.sh'
      $tag = (Select-String -Path $pin -Pattern '^TAG="(.+)"').Matches[0].Groups[1].Value
      $repo = (Select-String -Path $pin -Pattern '^REPO="(.+)"').Matches[0].Groups[1].Value
      # an install from an older pin keeps its marketplace entry: drop it, add it at this tag
      if ((claude plugin marketplace list 2>$null | Out-String) -match 'open-pstack') { claude plugin marketplace remove open-pstack }
      claude plugin marketplace add "$repo#$tag"
      claude plugin install pstack@open-pstack
      claude plugin update pstack@open-pstack
      if (@(Read-Lines $cm | Where-Object { $_ -eq '@skills/pstack/models.md' }).Count -eq 0) { [IO.File]::AppendAllText($cm, "`n@skills/pstack/models.md`n") }
    }
    $script:Did += 'the pstack plugin'
  } else { $script:Skipped += 'pstack plugin: no claude cli on PATH' }
}

# 9. the brain
if ($Brain) {
  $vault = Join-Path $Root 'vault'
  if (Test-Path $vault) { $script:Skipped += '~\vault exists, left as is' }
  else {
    if ($DryRun) { Write-Host 'would: create ~\vault' } else { Copy-Item (Join-Path $Src 'brain-template') $vault -Recurse }
    $script:Did += '~\vault'
  }
}

Write-Manifest

Write-Host ""
$label = if ($DryRun) { 'would install or update: ' } else { 'installed or updated: ' }
Write-Host ($label + $(if ($script:Did.Count) { $script:Did -join ' ' } else { 'nothing, all up to date' }))
foreach ($s in $script:Skipped) { Write-Host "skipped: $s" }
if ($script:Moved.Count) {
  if ($DryRun) { Write-Host ('would move to workflow-backups\: ' + ($script:Moved -join ' ')) } else { Write-Host ("moved to ${Backup}: " + ($script:Moved -join ' ')) }
}
if ($script:Had -and $script:Had -ne $Version) { Write-Host "version: $($script:Had) to $Version. what changed: $(Join-Path $Src 'CHANGELOG.md')" } else { Write-Host "version: $Version" }
Write-Host "next: restart claude code, then type /cook <a real task>."
