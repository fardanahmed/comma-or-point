# Reads lists of amounts (JSON on stdin) with decimal.Parse of .NET, for three cultures.
$columns = [Console]::In.ReadToEnd() | ConvertFrom-Json -NoEnumerate
$out = foreach ($column in $columns) {
  $found = [ordered]@{}
  foreach ($culture in '', 'en-US', 'de-DE') {
    $found[".NET decimal.Parse, $(if ($culture) { $culture } else { 'InvariantCulture' })"] = @(foreach ($text in $column) {
      $number = [decimal]0
      if ([decimal]::TryParse($text, 'Number', [cultureinfo]::GetCultureInfo($culture), [ref]$number)) { [double]$number } else { $null }
    })
  }
  $found
}
ConvertTo-Json @($out) -Depth 5 -Compress
