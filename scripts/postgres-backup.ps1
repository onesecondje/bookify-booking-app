[CmdletBinding(DefaultParameterSetName = 'Backup')]
param(
    [Parameter(ParameterSetName = 'Backup')]
    [string]$BackupDirectory,

    [Parameter(Mandatory, ParameterSetName = 'Verify')]
    [string]$VerifyArchive
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot

function Invoke-Compose {
    & docker compose @args
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose command failed (exit code $LASTEXITCODE)."
    }
}

$containerDirectory = $null
$partialArchive = $null
$restoreDatabase = $null
$databaseCreated = $false

Push-Location -LiteralPath $repositoryRoot
try {
    $databaseUser = Invoke-Compose exec -T postgres printenv POSTGRES_USER
    $sourceDatabase = Invoke-Compose exec -T postgres printenv POSTGRES_DB

    if ($PSCmdlet.ParameterSetName -eq 'Verify') {
        $archive = Get-Item -LiteralPath $VerifyArchive
        if ($archive.PSIsContainer -or $archive.Extension -ne '.dump') {
            throw 'Select an existing .dump archive.'
        }
    } else {
        if (-not $BackupDirectory) {
            $BackupDirectory = Join-Path $repositoryRoot 'backups'
        }
        $destination = New-Item -ItemType Directory -Force -Path $BackupDirectory
    }

    $containerDirectory = Invoke-Compose exec -T postgres mktemp -d /tmp/bookify-backup.XXXXXXXX
    if ($containerDirectory -notmatch '^/tmp/bookify-backup\.[a-zA-Z0-9]{8}$') {
        throw 'Unexpected temporary directory returned by PostgreSQL container.'
    }
    $containerArchive = "$containerDirectory/bookify.dump"

    if ($PSCmdlet.ParameterSetName -eq 'Backup') {
        $stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ')
        $file = Join-Path $destination.FullName "bookify-$stamp-$([guid]::NewGuid().ToString('N')).dump"
        $partialArchive = "$file.partial"
        Invoke-Compose exec -T postgres pg_dump --no-password --format=custom "--username=$databaseUser" "--file=$containerArchive" -- $sourceDatabase
        Invoke-Compose cp "postgres:$containerArchive" $partialArchive
        Move-Item -LiteralPath $partialArchive -Destination $file
        Write-Output $file
        return
    }

    Invoke-Compose cp $archive.FullName "postgres:$containerArchive"
    $restoreDatabase = 'bookify_restore_' + [guid]::NewGuid().ToString('N')
    Invoke-Compose exec -T postgres createdb --no-password "--username=$databaseUser" --maintenance-db=postgres --template=template0 -- $restoreDatabase
    $databaseCreated = $true
    Invoke-Compose exec -T postgres pg_restore --no-password "--username=$databaseUser" "--dbname=$restoreDatabase" --single-transaction --no-owner --no-privileges -- $containerArchive

    $verification = @'
SELECT json_build_object(
  'database', current_database(),
  'businesses', (SELECT count(*) FROM public.businesses),
  'specialists', (SELECT count(*) FROM public.specialists),
  'services', (SELECT count(*) FROM public.services),
  'assignments', (SELECT count(*) FROM public.specialist_services),
  'workingPeriods', (SELECT count(*) FROM public.specialist_working_periods),
  'scheduleOverrides', (SELECT count(*) FROM public.specialist_schedule_overrides),
  'overridePeriods', (SELECT count(*) FROM public.specialist_override_periods),
  'bookings', (SELECT count(*) FROM public.bookings),
  'appliedMigrations', (SELECT count(*) FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL),
  'bookingOverlapConstraint', EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'public.bookings'::regclass
      AND conname = 'bookings_no_active_overlap' AND contype = 'x' AND convalidated
  )
)
'@
    $summary = Invoke-Compose exec -T postgres psql --no-password "--username=$databaseUser" "--dbname=$restoreDatabase" --no-psqlrc --tuples-only --no-align --set=ON_ERROR_STOP=1 --command $verification
    $result = $summary | ConvertFrom-Json
    if ($result.database -ne $restoreDatabase -or $result.appliedMigrations -lt 1 -or -not $result.bookingOverlapConstraint) {
        throw 'The restored database is missing Bookify migration history or the booking overlap constraint.'
    }
    Write-Output $result
} finally {
    try {
        if ($databaseCreated -and $restoreDatabase -match '^bookify_restore_[0-9a-f]{32}$' -and $restoreDatabase -ne $sourceDatabase) {
            Invoke-Compose exec -T postgres dropdb --no-password "--username=$databaseUser" --maintenance-db=postgres -- $restoreDatabase
        }
    } finally {
        try {
            if ($containerDirectory -match '^/tmp/bookify-backup\.[a-zA-Z0-9]{8}$') {
                Invoke-Compose exec -T postgres rm -f -- "$containerDirectory/bookify.dump"
                Invoke-Compose exec -T postgres rmdir -- $containerDirectory
            }
            if ($partialArchive -and (Test-Path -LiteralPath $partialArchive)) {
                Remove-Item -LiteralPath $partialArchive
            }
        } finally {
            Pop-Location
        }
    }
}
