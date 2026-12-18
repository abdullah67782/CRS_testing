# Activity 14.4 / Task 3 on Windows:  powershell -File scripts\trace.ps1 -RollNo FA22-BCS-000
# Starts the API writing to server.log, creates TRC101 with x-correlation-id task4-<RollNo>,
# sends one failed login, stops the server and prints the grep output for your record.
param([Parameter(Mandatory = $true)][string]$RollNo)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$id = "task4-$RollNo"
Remove-Item server.log -ErrorAction SilentlyContinue
$p = Start-Process node -ArgumentList 'server.js' -RedirectStandardOutput server.log -RedirectStandardError server.err.log -PassThru -WindowStyle Hidden
try {
  for ($i = 0; $i -lt 60; $i++) { try { Invoke-WebRequest http://localhost:3000/health -UseBasicParsing | Out-Null; break } catch { Start-Sleep 1 } }
  $tok = (Invoke-RestMethod -Method Post http://localhost:3000/api/auth/login -ContentType 'application/json' `
    -Body '{"email":"teacher@example.com","password":"password123"}').accessToken
  $r = Invoke-WebRequest -Method Post http://localhost:3000/api/v1/courses -UseBasicParsing -ContentType 'application/json' `
    -Headers @{ Authorization = "Bearer $tok"; 'x-correlation-id' = $id } `
    -Body '{"code":"TRC101","title":"Trace Course","department":"CS","creditHours":3,"capacity":30}'
  "HTTP $($r.StatusCode)   x-correlation-id: $($r.Headers['x-correlation-id'])"
  try { Invoke-RestMethod -Method Post http://localhost:3000/api/auth/login -ContentType 'application/json' `
      -Headers @{ 'x-correlation-id' = "$id-badlogin" } -Body '{"email":"teacher@example.com","password":"wrong-pass"}' } catch { }
  Start-Sleep 1
} finally {
  Stop-Process -Id $p.Id -ErrorAction SilentlyContinue
  Start-Sleep 1
  Remove-Item server.err.log -ErrorAction SilentlyContinue
}
"`n--- grep $id server.log ---"
Select-String -Path server.log -Pattern $id -SimpleMatch | ForEach-Object Line
"`n--- secrets in server.log (should be 0) ---"
(Select-String -Path server.log -Pattern 'password123|wrong-pass|Bearer').Count
