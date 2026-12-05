/* Rota das Redes — configuração do ambiente.
   Este arquivo é gerado pelo empacotamento (tools/empacotar.js) para cada ambiente: beta, produção ou desenvolvimento.
   O código nunca decide o ambiente pelo endereço da página; decide por aqui.
   Valores desta cópia: DESENVOLVIMENTO (rodar localmente a partir do repositório). */
window.RR_CONFIG = Object.freeze({
  nome: 'Rota das Redes',
  versao: '0.6.0-rc.3',
  ambiente: 'desenvolvimento',      /* desenvolvimento | beta | producao */
  beta: true,                       /* seção "Versão beta" em Sobre e selo no topo (DEV aqui, BETA no pacote beta) */
  indexacao: false,                 /* só a produção pode ser indexada; a beta usa noindex */
  urlPublica: '',                   /* endereço público do site (sem barra final); vazio = não citar endereço */
  formulario: 'https://docs.google.com/forms/d/e/1FAIpQLSeo8rkZP3-FXoLO3NzOweFTBU8hu70VC8luq4tu-McniWsbXw/viewform',
  repositorio: 'https://github.com/miqueiaslandim/rota-das-redes',
  pdf: false                        /* documento PDF dos reconhecimentos: desligado (decisão registrada em docs/v0.6) */
});
