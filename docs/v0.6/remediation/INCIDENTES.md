# Resposta a incidentes e divulgação responsável

Use o canal privado de vulnerabilidades do GitHub quando estiver habilitado. Caso o canal esteja indisponível, peça contato privado pelos meios indicados em [SECURITY.md](../../../SECURITY.md), com um assunto genérico. A condição de funcionamento do canal e do `security.txt` deve ser verificada pelo mantenedor ao aprovar um pacote.

## Receber e classificar

- Registre hora, versão, SHA, ambiente, componente, sintoma e impacto aparente em registro privado de acesso restrito. Use identificadores de caso; preserve somente evidências necessárias.
- Solicite uma descrição mínima e dados sintéticos, com contexto suficiente para reproduzir o comportamento defensivamente em ambiente local autorizado.
- Remova ou substitua PCAPs reais, backups de usuários, nomes, comandos corporativos e credenciais antes de compartilhar. Se um segredo tiver vazado, revogue-o e rotacione-o nos provedores pertinentes. Registre o incidente pelo tipo e local, sem copiar o valor.
- Classifique separadamente severidade técnica, consistência de aprendizagem, alcance e urgência. Diferencie evidência confirmada, hipótese, limitação do navegador e condição de configuração. Vincule CWE/OWASP quando a classe puder ser sustentada.
- O mantenedor decide a contenção de acordo com o impacto. Perda de dados duráveis, publicação não autorizada, vazamento e vulnerabilidades críticas ou altas confirmadas recebem prioridade imediata.

## Conter e recuperar

1. Preserve logs mínimos, SHA e hashes do último pacote confiável. Evite reproduzir a falha com dados de estudantes. Pause homologação/publicação até registrar a decisão do mantenedor.
2. Se a disponibilidade pública ou a conta do provedor estiver afetada, comunique o mantenedor pelo canal autorizado. Uma decisão de reimplantar ou reverter exige avaliar a versão do armazenamento e seguir o [procedimento de rollback](MIGRACAO-ROLLBACK.md).
3. Corrija em branch isolada, com teste de regressão no caminho afetado e revisão do impacto nos dados preexistentes. Na validação, use cenários sintéticos equivalentes e verifique o ZIP servido com a política de segurança.
4. Registre o SHA corrigido, os retestes, o efeito do rollback, comunicações realizadas e ações pendentes. Preserve materiais privados conforme necessidade do caso e política definida pelo mantenedor.

## Comunicar e aprender

Coordene divulgação com o relator e o mantenedor depois de verificar a correção. Informe versões afetadas, impacto, mitigação e versão corrigida. Use um aviso público proporcional e preserve detalhes sensíveis em canal privado. Demais decisões sobre notificação, retenção e tratamento de dados pessoais cabem ao responsável pelo projeto com avaliação adequada.

Após o encerramento, avalie lacunas nos testes e controles, atribua responsáveis e datas, e atualize checklist, backlog e canal de comunicação. Evite transformar a resposta a incidentes em coleta de telemetria do estudante.
