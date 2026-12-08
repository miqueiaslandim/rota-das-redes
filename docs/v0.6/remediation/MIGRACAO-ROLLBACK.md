# Migração e rollback

O progresso é armazenado por origem no navegador. Outra porta, domínio ou perfil de navegador usa outro armazenamento. Para migrar de forma explícita, exporte o progresso na origem em que as atividades foram realizadas, guarde o arquivo localmente e importe na origem de destino. Verifique XP, estações, atividade recente, rubricas e conquistas antes de descartar a cópia original.

## Homologar com dados sintéticos

1. Use perfis de navegador separados para a beta anterior e a candidata local. Gere progresso sintético válido na beta anterior com atividades, XP, estado de estação e resultados da Central. Exporte e guarde um backup antes de iniciar a atualização.
2. Carregue a candidata em uma origem de teste e use o painel de progresso para importar. Compare a relação de dados apresentada pela interface. A substituição deve refletir o backup escolhido. Use combinação quando quiser preservar estado de ambos, com a semântica de mesclagem exibida.
3. Confirme os dados relevantes após relançar o site. Refaça o teste com duas abas, gravação indisponível e JSON inválido. Verifique também campos fora do backup, como preferências de aparência e atendimentos ainda em andamento.
4. Valide operações normais com a candidata e exporte um backup separado do novo estado. Compare a leitura desse arquivo em um perfil sintético de rollback antes de depender de compatibilidade com a versão antiga.

## Reverter em ensaio local

Sirva o artefato anterior em origem de teste separada e restaure primeiro o backup feito naquela versão. A versão anterior pode ignorar dados adicionados posteriormente. A aceitação de um JSON por ambas as versões não comprova equivalência de interpretação da rubrica, dos critérios ou da concorrência. Preserve o backup da candidata à parte, em especial se atividades novas tiverem sido realizadas.

Quando o backup esperado não estiver disponível ou a versão anterior sinalizar incompatibilidade, mantenha a cópia da versão mais nova e interrompa a restauração até verificar que o estado fonte permanece acessível. Sempre confira a versão da aplicação, o SHA do ZIP e o manifesto antes de um teste de rollback. Alterar um domínio, substituir a beta publicada ou reimplantar Cloudflare/GitHub Pages exige decisão própria do mantenedor.

## Convivência entre versões

Feche abas que ainda executam código anterior antes de testar uma restauração ou voltar de versão. A geração e o lock coordenam as abas que executam a remediação na mesma origem. Uma versão anterior do aplicativo não adquire o lock novo. Em navegador sem Web Locks, a releitura do armazenamento preserva as gerações nos fluxos sequenciais testados, sem garantir exclusão mútua para gravações simultâneas.

A estrutura v2 continua legível para a beta anterior. Ela pode descartar o detalhe da rubrica por tentativa e o registro de eventos de XP ao salvar novamente. No ensaio, a beta anterior leu o XP total e os laboratórios, e a candidata recuperou os eventos de XP com seu backup moderno original. Baixe o backup moderno antes de usar o leitor antigo e conserve o backup inicial. Se o app avisar que o espelho não foi atualizado, use o backup exportado para o ensaio.
