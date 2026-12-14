# Persistência do Manati

A migração 001 já foi aplicada em neon-piscicultura / main / neondb. Execute apenas uma vez em outra base antes de iniciar a aplicação, com uma conexão direta já configurada no ambiente do psql.

    psql -X -v ON_ERROR_STOP=1 -f db/001_normalize.sql

A transação bloqueia a tabela de origem, preserva o documento original em manati.legacy_snapshot e exige igualdade entre a projeção e a origem antes do commit. Em banco vazio, a primeira leitura inicializa os dados padrão. Sem DATABASE_URL, o aplicativo usa dados temporários.

Aplique a migração 002 após a 001 antes de usar a versão com responsável pelo pagamento. Custos anteriores podem permanecer sem responsável.

    psql -X -v ON_ERROR_STOP=1 -f db/002_responsavel_pagamento.sql

## Modelo e gravação

O esquema manati guarda unidades, projeto, cores, premissas, tanques, lotes, movimentacoes, custos e receitas. A chave do tanque inclui a unidade. A ordem dos registros preserva a sequência da interface. Tanques removidos ficam com ordem nula para preservar referências históricas. A coluna phase do lote deve corresponder à do tanque. Os valores monetários usam numeric. O histórico fica em public.correcao_saldo.

public.project_state é uma visão de compatibilidade. A versão anterior pode ler e atualizar a linha existente. O cliente novo envia o estado completo com x-expected-updated-at. manati.salvar compara a versão sob bloqueio, grava as mudanças e registra novos ajustes na mesma transação. Não altere as tabelas diretamente, pois isso contornaria a versão. Os conflitos continuam no nível do projeto. O limite HTTP permanece em 1 MB.

db/test.sql verifica a igualdade inicial, a concorrência, a venda vinculada, as referências e o histórico com rollback. Use somente em uma cópia isolada logo após a migração, antes de novos lançamentos. Para reverter a migração, suspenda gravações, faça um backup novo e use db/rollback.sql com o código antigo. A reversão copia o estado atual e preserva o esquema em manati_arquivado. Não reaplique a migração sobre uma reversão sem revisar os nomes arquivados.

## Backup e teste de recuperação

O backup manual requer sessão válida no Neon CLI e ferramentas PostgreSQL 17 ou superior. Para executar manualmente no Windows com PowerShell 7, na raiz do projeto, use

    pwsh -NoProfile -File scripts/backup-neon.ps1

O script exporta neondb em formato custom, confere o catálogo, lê o arquivo inteiro e compara SHA-256. Os arquivos em backups/ estão fora do Git. São cópias sem criptografia própria, incluem neon_auth e podem ser sincronizadas pelo OneDrive. Não compartilhe essa pasta. Nenhum arquivo antigo é apagado automaticamente.

Para validar um backup posterior à migração em uma instância PostgreSQL local isolada, use um nome novo e o arquivo .sha256 ao lado do dump. Ajuste PgBin e RestoreBin conforme a instalação. O usuário local precisa poder criar bancos.

    pwsh -NoProfile -File scripts/test-restore.ps1 -Dump backups/ARQUIVO.dump -Database manati_test_copia -Port 5432

O teste restaura somente os esquemas de aplicação public e manati, sem papéis, permissões ou neon_auth. Para compatibilidade com PostgreSQL 16, omite transaction_timeout e a opção de coluna pg_attver do Neon durante a leitura. O dump permanece intacto. O banco de teste fica disponível localmente até ser removido pelo operador. Não execute a migração 001 sobre um dump já migrado.
