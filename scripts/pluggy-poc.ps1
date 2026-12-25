#requires -Version 5.1
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

Add-Type -AssemblyName System.Windows.Forms
[Windows.Forms.Application]::EnableVisualStyles()

function Read-PrivateField([string]$Label, [int]$Step) {
    $form = [Windows.Forms.Form]::new()
    try {
        $form.Text = "MeuBolso | Pluggy - Mercado Pago ($Step/3)"
        $form.StartPosition = 'CenterScreen'
        $form.FormBorderStyle = 'FixedDialog'
        $form.MaximizeBox = $false
        $form.ClientSize = [Drawing.Size]::new(470, 157)
        $form.Font = [Drawing.Font]::new('Segoe UI', 10)
        $caption = [Windows.Forms.Label]::new()
        $caption.SetBounds(18, 16, 430, 24)
        $caption.Text = "$Label - use Ctrl+V ou o botao Colar"
        $field = [Windows.Forms.TextBox]::new()
        $field.SetBounds(18, 46, 340, 28)
        $field.UseSystemPasswordChar = $true
        $paste = [Windows.Forms.Button]::new()
        $paste.SetBounds(365, 44, 86, 30)
        $paste.Text = 'Colar'
        $paste.Add_Click({
            $field.Focus() | Out-Null
            $field.SelectAll()
            $field.Paste()
        })
        $cancel = [Windows.Forms.Button]::new()
        $cancel.SetBounds(210, 100, 100, 34)
        $cancel.Text = 'Cancelar'
        $cancel.DialogResult = 'Cancel'
        $next = [Windows.Forms.Button]::new()
        $next.SetBounds(318, 100, 133, 34)
        $next.Text = if ($Step -eq 3) { 'Consultar' } else { 'Continuar' }
        $next.Enabled = $false
        $field.Add_TextChanged({ $next.Enabled = ![string]::IsNullOrWhiteSpace($field.Text) })
        $next.DialogResult = 'OK'
        $form.Controls.AddRange(@($field, $caption, $paste, $cancel, $next))
        $form.AcceptButton = $next
        $form.CancelButton = $cancel
        $form.Add_Shown({ $form.Activate(); $field.Focus() | Out-Null })
        if ($form.ShowDialog() -ne 'OK') { throw 'cancel' }
        return $field.Text.Trim()
    } finally { $form.Dispose() }
}

function Confirm-PassportItem([string]$Id) {
    $suffix = $Id.Substring($Id.Length - 6)
    $message = "O conector pessoal da Pluggy nao identifica o banco.`n`nNo Passport, abra Acesso via API > Conexoes na API. Confira o Item ID do Mercado Pago (final $suffix).`n`nVoce confirma que o Item ID informado pertence ao Mercado Pago e deseja consultar os dados?"
    $answer = [Windows.Forms.MessageBox]::Show($message, 'MeuBolso | Confirmar banco', 'YesNo', 'Question', 'Button2')
    return $answer -eq 'Yes'
}

function Request-Pluggy([string]$Path, [hashtable]$Body) {
    $options = @{
        Uri = "https://api.pluggy.ai$Path"
        MaximumRedirection = 0
        UseBasicParsing = $true
        TimeoutSec = 30
        Verbose = $false
        Debug = $false
    }
    if ($Body) {
        $options.Method = 'Post'
        $options.ContentType = 'application/json'
        $options.Body = ConvertTo-Json $Body -Compress
    } else {
        $options.Headers = @{ 'X-API-KEY' = $apiKey }
    }
    Invoke-RestMethod @options
}

$stage = 'preenchimento'
try {
    Write-Host 'MeuBolso | Mercado Pago | Leitura local pela Pluggy'
    Write-Host 'Cole um campo por vez. Nunca informe senha ou codigo do banco.'
    $credentials = @{
        clientId = Read-PrivateField 'Client ID' 1
        clientSecret = Read-PrivateField 'Client Secret' 2
    }
    $itemId = Read-PrivateField 'Item ID' 3
    [guid]$parsed = [guid]::Empty
    if (![guid]::TryParseExact($itemId, 'D', [ref]$parsed)) { throw 'item' }

    $stage = 'autenticacao'
    $apiKey = (Request-Pluggy '/auth' $credentials).apiKey
    $credentials = $null
    if (!$apiKey) { throw 'auth' }
    $stage = 'MP01 - consulta do Item ID na Pluggy'
    $item = Request-Pluggy "/items/$itemId"
    $stage = 'MP02 - resposta sem identificador da conexao'
    if ($item -is [string]) { $item = ConvertFrom-Json -InputObject $item }
    if (!$item.id) { throw 'missing item' }
    $stage = 'MP03 - identificador diferente do informado'
    if ($item.id -ne $itemId) { throw 'item mismatch' }

    $connector = $item.connector
    $connectorId = [string]$connector.id
    if ($connectorId -match '^[0-9]{1,9}$') {
        Write-Host "Codigo publico do conector: $connectorId"
        if ([string]::IsNullOrWhiteSpace($connector.name)) {
            $stage = 'MP04 - consulta do cadastro do conector'
            $connector = Request-Pluggy "/connectors/$connectorId"
            if ([string]$connector.id -ne $connectorId) { throw 'connector mismatch' }
        }
    }
    $stage = 'MP05 - conector sem nome na resposta'
    if ([string]::IsNullOrWhiteSpace($connector.name)) { throw 'missing name' }
    $name = $connector.name.Normalize() -replace '[\s\p{Cf}\p{Pd}._]+', ' '
    if ($connectorId -eq '200') {
        $stage = 'MP06 - conector pessoal nao reconhecido'
        if ($name.Trim() -notmatch '^(meu *pluggy|pluggy *passport)$' -or $connector.isSandbox) { throw 'connector' }
        if (!(Confirm-PassportItem $itemId)) {
            Write-Host 'Cancelado. Nenhuma conta ou transacao foi consultada.'
            return
        }
        Write-Host 'Conexao pessoal validada. Mercado Pago confirmado por voce.'
    } else {
        $stage = 'MP06 - nome da instituicao nao reconhecido. Confira o Item ID no Passport'
        if ($name -notmatch '\bmercado *pago\b' -or $connector.isSandbox) { throw 'connector' }
        Write-Host 'Autenticacao e instituicao confirmadas.'
    }
    $stage = 'estado da conexao (confira o Passport)'
    if ($item.status -ne 'UPDATED') { throw 'status' }

    $today = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([datetime]::UtcNow, 'E. South America Standard Time')
    $from = $today.AddDays(-89).ToString('yyyy-MM-dd')
    $to = $today.ToString('yyyy-MM-dd')
    $stage = 'contas bancarias'
    $list = Request-Pluggy "/accounts?itemId=$itemId&type=BANK"
    if (!$list.results.Count -or $list.totalPages -gt 1 -or $list.total -gt $list.results.Count) { throw 'accounts' }
    Write-Host "Periodo solicitado: $from a $to (Brasilia)."
    $index = 0
    foreach ($account in $list.results) {
        $stage = 'validacao da conta e do saldo'
        $id = $account.id
        if ($account.itemId -ne $itemId -or $account.type -ne 'BANK' -or
            ![guid]::TryParseExact($id, 'D', [ref]$parsed) -or $account.currencyCode -ne 'BRL' -or
            $account.balance -isnot [ValueType] -or $account.balance -is [bool]) { throw 'account' }
        $index++
        Write-Host "Conta $index - saldo em reais recebido."
        if ((Read-Host 'Exibir o saldo neste terminal para comparar? [s/N]') -eq 's') {
            Write-Host ([decimal]$account.balance).ToString('C2', [cultureinfo]'pt-BR')
        }
        $stage = 'transacoes'
        $ids = [Collections.Generic.HashSet[string]]::new()
        $pages = [Collections.Generic.HashSet[string]]::new()
        $duplicates = $categorized = 0
        $query = "?accountId=$id&dateFrom=$from&dateTo=$to"
        do {
            if (!$pages.Add($query) -or $pages.Count -gt 100) { throw 'pagination' }
            $page = Request-Pluggy "/v2/transactions$query"
            if ($page.results -isnot [array] -or !$page.PSObject.Properties['next']) { throw 'response' }
            foreach ($tx in $page.results) {
                if (!$tx.id -or $tx.accountId -ne $id -or $null -eq $tx.amount -or !$tx.date) { throw 'transaction' }
                if (!$ids.Add($tx.id)) { $duplicates++; continue }
                if ($tx.categoryId -or $tx.category) { $categorized++ }
            }
            $query = $page.next
            if ($null -ne $query -and ($query -isnot [string] -or !$query.StartsWith('?') -or
                $query -notmatch "(^|[?&])accountId=$id(&|$)" -or $query -notmatch '[?&]after=[^&]+')) { throw 'cursor' }
        } while ($null -ne $query)
        Write-Host "Transacoes unicas: $($ids.Count) | Com categoria: $categorized | IDs repetidos: $duplicates"
        if (!$ids.Count) { Write-Host 'Sem movimentos retornados. Confira o periodo no banco.' }
    }
    Write-Host 'Leitura concluida. Confira os resultados antes de validar a integracao.'
} catch {
    $status = $_.Exception.Response.StatusCode
    $detail = if ($status) { " (HTTP $([int]$status))" }
        elseif ($_.Exception -is [Net.WebException]) { " (rede: $($_.Exception.Status))" }
        elseif ($stage -like 'MP*') { " ($($_.Exception.GetType().Name))" }
        else { '' }
    Write-Host "Leitura interrompida em: $stage$detail. Nao compartilhe credenciais."
    exit 1
} finally {
    $credentials = $apiKey = $itemId = $item = $list = $account = $page = $tx = $ids = $pages = $query = $id = $null
}
