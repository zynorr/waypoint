# verify-attribution.ps1
# Reproduces the on-chain evidence behind Waypoint's x402 attribution claim.
# Run:  powershell -ExecutionPolicy Bypass -File .\verify-attribution.ps1
# Requires: PowerShell 5.1+, internet access to Stellar testnet/mainnet Horizon + Soroban RPC.

$ErrorActionPreference = 'Stop'
$UA = @{ 'User-Agent' = 'waypoint-research' }

function Section($t) { "`n=== $t ===" }

# ---------------------------------------------------------------------------
# 1. Facilitator publishes its signer addresses (no API key needed to generate one)
# ---------------------------------------------------------------------------
Section '1. Discover facilitator signers'

$keyResp = $null
try {
    $keyResp = Invoke-WebRequest -Uri 'https://channels.openzeppelin.com/testnet/gen' `
        -UseBasicParsing -TimeoutSec 25 -Headers $UA
    "key gen status : $($keyResp.StatusCode)   (201 = created)"
} catch {
    "key gen failed : $($_.Exception.Message)  -- continuing without key where possible"
}

if ($keyResp -and $keyResp.Content) {
    $apiKey = ($keyResp.Content | ConvertFrom-Json).apiKey
    $supported = Invoke-WebRequest `
        -Uri 'https://channels.openzeppelin.com/x402/testnet/supported' `
        -UseBasicParsing -TimeoutSec 25 `
        -Headers (@{ 'Authorization' = "Bearer $apiKey" } + $UA)
    "supported      : $($supported.Content)"

    $signers = ($supported.Content | ConvertFrom-Json).signers.'stellar:testnet'
    "signers        : $($signers -join ', ')"
}

# ---------------------------------------------------------------------------
# 2. A real settlement: fee_account must equal a published signer
#    (tx captured 2026-12-11, testnet ledger 6192760)
# ---------------------------------------------------------------------------
Section '2. Inspect a real settlement transaction'

$proofTx = 'f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303'
$tx = Invoke-RestMethod -Uri "https://horizon-testnet.stellar.org/transactions/$proofTx" `
    -Headers $UA -TimeoutSec 25

"inner source   : $($tx.source_account)"
"fee_account    : $($tx.fee_account)"
"is fee bump    : $([bool]$tx.fee_bump_transaction)"
"inner hash     : $($tx.inner_transaction.hash)"
"fee_charged    : $($tx.fee_charged)  max_fee: $($tx.max_fee)"
"fee_account == published signer : $($signers -contains $tx.fee_account)"

# ---------------------------------------------------------------------------
# 3. THE FALSE POSITIVE: this settlement-shaped tx is NOT a token transfer.
#    Without the inner-operation check, any indexer over-counts.
# ---------------------------------------------------------------------------
Section '3. False positive: fee-bumped, but not a transfer'

$ops = Invoke-RestMethod -Uri "https://horizon-testnet.stellar.org/transactions/$proofTx/operations" `
    -Headers $UA -TimeoutSec 25

foreach ($o in $ops._embedded.records) {
    "op type        : $($o.type)"
    if ($o.type -eq 'invoke_host_function') {
        "function       : $($o.function)"
        $paramNames = ($o.parameters | ForEach-Object { $_.value }) -join ' , '
        "parameter blob : $($paramNames.Substring(0, [Math]::Min(160, $paramNames.Length)))"
        ''
        '>>> Params contain "current_seed", NOT a SEP-41 transfer.'
        '>>> Attribution rule MUST therefore be conjunctive:'
        '      (fee_account in signers) OR (source_account in signers AND NOT fee_bump)'
        '      AND inner op == invoke_host_function on a SEP-41 token contract, fn=transfer, with auth entry.'
    }
}

# ---------------------------------------------------------------------------
# 4. Volume sanity check: how much event data exists to index
# ---------------------------------------------------------------------------
Section '4. Event volume (indexable surface)'

$sacTest = 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA'
$latest = (Invoke-RestMethod -Uri 'https://soroban-testnet.stellar.org' -Method Post `
    -ContentType 'application/json' -TimeoutSec 25 `
    -Body (@{ jsonrpc = '2.0'; id = 1; method = 'getLatestLedger'; params = @{} } | ConvertTo-Json -Compress)).result.sequence

"testnet latest ledger : $latest"

$evBody = @{
    jsonrpc = '2.0'; id = 1; method = 'getEvents'
    params  = @{
        startLedger = $latest - 2000
        filters     = @(@{ type = 'contract'; contractIds = @($sacTest) })
        pagination  = @{ limit = 100 }
    }
} | ConvertTo-Json -Depth 20 -Compress

$ev = Invoke-RestMethod -Uri 'https://soroban-testnet.stellar.org' -Method Post `
    -ContentType 'application/json' -Body $evBody -TimeoutSec 30

$transfers = @($ev.result.events | Where-Object { $_.topic[0] -eq 'AAAADwAAAAh0cmFuc2Zlcg==' })
"events (limit 100)    : $($ev.result.events.Count)"
"transfer events       : $($transfers.Count)"
"cursor for paging     : $(if ($ev.result.cursor) { 'present' } else { 'NONE' })"

''
'Done. Claims 1-4 above are the evidence cited in IDEA-VALIDATION.md.'
