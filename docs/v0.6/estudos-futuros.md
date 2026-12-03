# Estudos futuros: avaliações, credenciais verificáveis e backend mínimo (Etapa F)

**Somente planejamento.** Nada disto foi implementado, contratado ou configurado. Nesta versão não há backend,
Workers, D1, R2, Turnstile, cadastro, login nem coleta de dados. A decisão sobre a arquitetura de certificação é do
mantenedor. Fontes conferidas em 02/12/2026; preços e limites mudam.

## 1. O problema

Os reconhecimentos RDR são calculados no navegador, com dados que a própria pessoa controla. Isso basta para
motivação e registro pessoal, mas **não** permite que um terceiro confie no selo. Qualquer credencial verificável
exige que alguém além da pessoa (um servidor do projeto, ou um emissor) ateste o resultado e assine.

## 2. Opções avaliadas

| Opção | O que resolve | Custo e dependência | Riscos |
|---|---|---|---|
| A. Manter local (atual) | Motivação, registro pessoal | zero | Não verificável; precisa do aviso claro (já existe) |
| B. Avaliação supervisionada pela comunidade (ex.: banca ao vivo) | Confiança social | tempo de voluntários | Escala; subjetividade; logística |
| C. Backend mínimo próprio que aplica uma avaliação e assina o resultado | Verificação real do que foi avaliado | baixo no plano gratuito (ver §3), mas exige operação, LGPD e segurança contínua | Fraude na avaliação remota (consulta, outra pessoa fazendo); dados pessoais; manutenção |
| D. Open Badges 3.0 emitidos pelo backend de (C) | Formato aberto e verificável (Verifiable Credentials 2.0) | implementação e chaves de assinatura | Gestão de chaves; revogação; o formato não prova *como* a avaliação foi feita |
| E. Plataforma de terceiros (ex.: Credly) | Verificação, vitrine, integração | contrato com a empresa; preço sob cotação | Custo fixo anual; dependência; o emissor passa por contratação formal |
| F. "Adicionar ao perfil" do LinkedIn | Comodidade para a pessoa | gratuito | Só preenche campos do perfil; não verifica nada sozinho. Usar apenas quando houver URL de verificação real (C/D/E) |

Fatos de apoio:
- **Open Badges 3.0** (1EdTech) é a versão alinhada ao modelo de Verifiable Credentials 2.0 do W3C; cada credencial é assinada pelo emissor e pode ser verificada criptograficamente. Especificação final publicada em 2024.
- **Credly** (Pearson): preço por cotação, conforme tamanho da organização e volume; o emissor passa por contratação formal antes de emitir.
- **LinkedIn "Add to Profile"**: link com parâmetros (`startTask=CERTIFICATION_NAME`, `name`, `organizationId` ou `organizationName`, `issueYear`, `issueMonth`, `certUrl`, `certId`) que abre o formulário do perfil já preenchido. Não há verificação pelo LinkedIn.

## 3. Viabilidade técnica de um piloto mínimo (Cloudflare)

Limites oficiais do plano gratuito (conferidos em 02/12/2026):
- **Workers**: 100.000 requisições por dia; 10 ms de CPU por invocação; 128 MB de memória.
- **D1**: 5 milhões de linhas lidas e 100 mil linhas escritas por dia; 5 GB no total; ao estourar a cota diária, as consultas falham até 00:00 UTC.
- **Turnstile** (anti-robô): gratuito; widgets limitados por conta no plano gratuito; a validação no servidor (siteverify) é obrigatória.

Para o público atual, esses limites sobram. O custo real não é dinheiro: é **operação** (atualizar, monitorar,
responder incidentes), **dados pessoais** (LGPD: base legal, retenção, direito de exclusão) e **integridade da
avaliação**.

## 4. Proposta de piloto: RDR-NF verificável (para decisão do mantenedor)

1. Avaliação própria do RDR-NF servida por um Worker: banco de questões que não está no site público, sorteio por
   tentativa, tempo limitado, uma tentativa por período.
2. Turnstile antes de iniciar (reduz automação; não impede consulta nem outra pessoa fazendo a prova).
3. D1 guarda só: identificador aleatório da credencial, sigla, versão dos critérios, data e nota — **sem nome, sem
   e-mail**. A pessoa digita o nome só na hora de gerar o documento, que não é guardado no servidor.
4. Página pública de verificação `.../verificar/<id>` que diz: "credencial RDR-NF v1.0 emitida em <data>; a
   identidade do titular não é verificada".
5. Opcional depois: emitir como Open Badge 3.0 assinado (chave guardada como segredo do Worker; plano de rotação e
   revogação).
6. Critérios de saída do piloto: zero incidente de segurança; taxa de fraude estimada aceitável; custo de operação
   que caiba no tempo do mantenedor.

## 5. O que continua proibido até decisão explícita

Cadastro obrigatório; coleta de CPF, e-mail, telefone, endereço, data de nascimento ou documentos; telemetria;
cookies de publicidade; APIs pagas; chamar o resultado local de "certificado verificável".
