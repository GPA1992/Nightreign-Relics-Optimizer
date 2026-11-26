# Nightreign Relic Optimizer

Monte builds de **Elden Ring Nightreign** usando as relíquias do seu próprio save. O otimizador compara cálices e combinações no modo Normal e na Profundeza da Noite. Você pode abrir um preset do jogo, testar uma troca e ver quanto a pontuação mudou.

## Instalação no Windows

1. Baixe o ZIP do repositório no GitHub e extraia a pasta. Se já usa Git, também pode clonar o repositório.
2. Dê dois cliques em **`Iniciar-Nightreign.cmd`**. O script instala o Node.js LTS pelo WinGet, se necessário, e baixa as dependências com `npm ci`. Na primeira execução (e depois de atualizar o código) ele compila a versão otimizada do app, o que leva cerca de um minuto; nas próximas, abre direto.
3. O navegador abre quando o servidor estiver pronto. A porta padrão é `3000`. Se estiver ocupada, o script escolhe a próxima porta livre e mostra o endereço na janela.

Mantenha a janela aberta enquanto usa o app. Pressione `Ctrl+C` para encerrá-lo. Se o Windows pedir autorização para instalar o Node.js, conclua a instalação antes de continuar. Sem WinGet, instale o [Node.js LTS](https://nodejs.org/en/download) e rode o script novamente. [Documentação do WinGet](https://learn.microsoft.com/windows/package-manager/winget/)

Para editar o código com recarga automática, rode `.\Iniciar-Nightreign.cmd -Dev`. Esse modo é bem mais lento.

Se a janela fechar antes de você conseguir ler o erro, abra o PowerShell na pasta extraída e rode `.\Iniciar-Nightreign.cmd`. A mensagem fica visível no terminal. Verifique se você extraiu o ZIP inteiro e se `Iniciar-Nightreign.cmd`, `Iniciar-Nightreign.ps1` e a pasta `nr-opt` estão no mesmo lugar.

## Como encontrar e importar seu save

1. Feche o Nightreign. Se usa a Steam Cloud, aguarde a sincronização.
2. Abra o **Explorador de Arquivos**, cole `%APPDATA%\Nightreign` na barra de endereços e pressione Enter.
3. Abra a subpasta com o número da sua conta Steam. Se houver várias, confira a data de modificação dos arquivos para identificar o save que você usa.
4. Copie o arquivo **`NR0000.sl2`** para uma pasta de sua escolha. O app também aceita uma cópia com a extensão `.sl2.bak`.
5. Na barra superior do app, clique em **Importar save** e selecione a cópia. Depois de obter, vender ou trocar relíquias no jogo, clique em **Atualizar save** e selecione uma cópia atualizada.

O app aceita arquivos de até 32 MiB e lê o primeiro personagem válido do save. A importação atualiza as relíquias, os presets do jogo e os cálices detectados. O arquivo original permanece intacto. O processamento acontece no servidor local, e o inventário extraído fica em `.nightreign/inventory.json` para a próxima sessão. As builds que você salva na bancada ficam no navegador, associadas ao endereço local usado.

## O que dá para fazer

- **Bancada de builds** — escolha um personagem, abra uma build Meta ou use **Criar** para selecionar focos como Força, Defesa ou Recarga.
- **Só cálices que tenho** — limita as sugestões automáticas e as notas dos presets Meta aos cálices detectados no save.
- **Equipe** — selecione Solo para tirar da nota os efeitos exclusivos de suporte a aliados. Em Trio, o otimizador volta a considerar esses efeitos.
- **Presets** — abra os presets importados do jogo ou as builds que você salvou no navegador. As builds Meta mostram a nota no modo Normal e na Profundeza.
- **Editar combinação** — compare as relíquias compatíveis com cada slot. A lista mostra a variação de pontuação, os efeitos e as maldições de cada opção.
- **Inventário** — filtre por cor, tamanho, personagem, maldição ou efeitos individuais. Você pode pedir, por exemplo, Força e Equilíbrio na mesma relíquia.
- **Bônus condicionais** — desmarque a opção de Invasores da Noite e Prisões Eternas para ignorar esses bônus ao calcular as notas.

## Desenvolvimento e publicação

Com Node.js 22 ou superior, você também pode iniciar manualmente pelo PowerShell.

```powershell
cd nr-opt
npm.cmd ci
npm.cmd run dev
```

Abra `http://localhost:3000`. Para validar mudanças, rode `npm.cmd run lint` e `npm.cmd run build` dentro de `nr-opt`. O app precisa de um servidor Next.js local para importar saves. O GitHub hospeda o código-fonte, e uma página estática no GitHub Pages não oferece a rota de importação.

O `.gitignore` exclui os saves e as exportações pessoais. Antes de publicar, confira `git status --short` e `git ls-files` para verificar se arquivos privados já entraram no índice. A regra de ignore não retira arquivos que já estavam versionados.

### Dados do jogo

As builds Meta dos dez Nightfarers usam os arquivos de pesquisa em `meta/`. Para gerar o catálogo público do app depois de editar a pesquisa, rode `py -3 scripts/export_site.py --optimizer-only` na raiz. Essa opção funciona sem um save ou exportação pessoal.

`data/game-data.json` e `data/effect-stats.json` são catálogos genéricos. O app usa esses dados para carregar os números dos efeitos sem exigir que o jogo, o Python ou um `regulation.bin` estejam instalados na máquina que recebe o save. Algumas relíquias de patches mais novos podem ficar de fora até o catálogo ser atualizado. Cálices comprados, mas nunca equipados, usados ou guardados num preset, podem aparecer como indisponíveis.

Para atualizar o catálogo numérico a partir de um `regulation.bin` compatível, use os scripts de manutenção. Essa etapa é opcional para quem usa o app.

```powershell
py -3 -m pip install cryptography zstandard
py -3 scripts/export_effect_stats.py "C:\caminho\do\jogo\Game\regulation.bin"
```

### Créditos

- Formato do save e dos presets — [metinc/nightreign-relic-browser](https://github.com/metinc/nightreign-relic-browser), [Hapfel1/er-save-manager](https://github.com/Hapfel1/er-save-manager) e TKGP.
- Catálogo de jogo, builds e maldições — [tonydavis629/nightreign-relic-vault](https://github.com/tonydavis629/nightreign-relic-vault) e [HogChampTV/nightreign-relic-optimizer](https://github.com/HogChampTV/nightreign-relic-optimizer).
- Parâmetros do jogo — [Smithbox](https://github.com/vawser/Smithbox) e SoulsFormats. Ícones e conteúdo do jogo pertencem aos respectivos titulares.
