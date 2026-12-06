$msbuild = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\MSBuild.exe"
$proj = "D:\API's\SmartAttendance_API.csproj"
$cscPath = "D:\API's\packages\Microsoft.CodeDom.Providers.DotNetCompilerPlatform.2.0.1\tools\RoslynLatest"
$destBin = "D:\Fyp_Project\Published API\bin"

Write-Host "Building $proj..." -ForegroundColor Cyan
& $msbuild $proj /t:Rebuild /p:Configuration=Debug /p:VSToolsPath="" /p:CscToolPath="$cscPath"

if ($LASTEXITCODE -eq 0) {
    Copy-Item "D:\API's\bin\SmartAttendance_API.dll" "$destBin\SmartAttendance_API.dll" -Force
    Copy-Item "D:\API's\bin\SmartAttendance_API.pdb" "$destBin\SmartAttendance_API.pdb" -Force
    Write-Host "Build and Deploy to IIS Successful!" -ForegroundColor Green
} else {
    Write-Host "Build Failed!" -ForegroundColor Red
    exit 1
}

