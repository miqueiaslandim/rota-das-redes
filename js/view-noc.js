/* Central de Operações. Cada cenário conserva uma sessão enquanto a página estiver aberta. */
(function () {
  'use strict';

  const sessions = new Map();
  let activeId;
  const phases = { open: 'Em aberto', corrected: 'Aguardando validação', verified: 'Validado' };
  const priorities = { P1: 'Crítica', P2: 'Alta', P3: 'Moderada' };

  function getIncident(scenario) {
    if (!sessions.has(scenario.id)) {
      const session = window.NocEngine.create(scenario);
      sessions.set(scenario.id, {
        session, node: session.snapshot().device, history: [], transcript: [], resolutionOpen: false
      });
    }
    return sessions.get(scenario.id);
  }

  function downloadReport(scenario, snapshot) {
    const hypothesis = scenario.hypotheses.find(item => item.id === snapshot.hypothesis);
    const report = [
      `${scenario.ticket} | ${scenario.title}`,
      `Rota das Redes · rede fictícia · ${scenario.severity} · ${scenario.site}`,
      `Estado do cenário · ${phases[snapshot.phase]}`,
      '', 'Impacto inicial', scenario.impact,
      '', 'Evidências coletadas',
      ...snapshot.evidence.map(item => `- ${item.label} · ${item.observation}`),
      '', 'Hipótese principal', hypothesis ? hypothesis.label : 'Ainda não registrada.',
      '', 'Registro do atendimento', snapshot.notes || 'Ainda não preenchido.'
    ].join('\n');
    const url = URL.createObjectURL(new Blob([report], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${scenario.ticket.toLowerCase()}-atendimento.txt`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.RR_VIEWS = window.RR_VIEWS || {};
  window.RR_VIEWS.noc = function (ctx) {
    const { h } = ctx;
    const scenarios = window.NocScenarios.slice().sort((a, b) => a.severity.localeCompare(b.severity));
    const page = h('div', { class: 'page noc' });
    const counts = h('dl', { class: 'noc-counts', 'aria-label': 'Estado da fila de incidentes' });
    const phaseCounts = Object.keys(phases).map(phase => {
      const value = h('dd', null, '0');
      counts.append(h('div', { 'data-phase': phase }, h('dt', null, phases[phase]), value));
      return { phase, value };
    });
    const queue = h('ul', { class: 'noc-queue' });
    const workspace = h('article', { class: 'noc-workspace', 'aria-labelledby': 'noc-incident-title' });
    const title = h('h1', { class: 'page-title' }, 'Central de Operações');
    page.append(
      h('header', { class: 'noc-header' },
        h('div', { class: 'noc-intro' }, title,
          h('p', { class: 'lead small' }, 'Investigue alertas de uma rede fictícia, aplique mudanças e valide o atendimento.')),
        counts),
      h('div', { class: 'noc-layout' },
        h('aside', { class: 'noc-queue-pane', 'aria-labelledby': 'noc-queue-title' },
          h('div', { class: 'noc-queue-head' }, h('h2', { id: 'noc-queue-title' }, 'Fila de incidentes'),
            h('p', { class: 'muted' }, 'Por prioridade')), queue),
        workspace)
    );

    const rows = scenarios.map(scenario => {
      const status = h('span', { class: 'noc-queue-status' });
      const row = h('button', {
        class: 'noc-queue-button', type: 'button', 'data-incident': scenario.id,
        onClick() {
          if (activeId !== scenario.id) open(scenario, true);
        }
      }, h('span', { class: 'noc-queue-meta' },
        h('span', { class: `noc-priority noc-${scenario.severity.toLowerCase()}` }, scenario.severity),
        h('span', null, scenario.ticket)),
      h('strong', null, scenario.title), status);
      queue.append(h('li', null, row));
      return { scenario, row, status };
    });

    function updateQueue() {
      const tally = { open: 0, corrected: 0, verified: 0 };
      for (const { scenario, row, status } of rows) {
        const { phase } = getIncident(scenario).session.snapshot();
        tally[phase]++;
        row.setAttribute('aria-pressed', String(scenario.id === activeId));
        status.textContent = phases[phase];
        status.dataset.phase = phase;
      }
      for (const { value, phase } of phaseCounts) value.textContent = tally[phase];
    }

    function open(scenario, focusTitle = false) {
      activeId = scenario.id;
      const focusedTitle = drawIncident(ctx, workspace, scenario, getIncident(scenario), updateQueue);
      updateQueue();
      if (focusTitle) focusedTitle.focus();
    }

    open(scenarios.find(scenario => scenario.id === activeId) || scenarios[0]);
    return page;
  };

  function drawIncident(ctx, workspace, scenario, incident, updateQueue) {
    const { h, btn } = ctx;
    const session = incident.session;
    let snap = session.snapshot();
    let commandIndex = incident.history.length;
    const title = h('h2', { id: 'noc-incident-title', tabindex: '-1' }, scenario.title);
    const phase = h('span', { id: 'noc-phase', class: 'noc-phase', role: 'status' });
    const status = h('p', { class: 'noc-operation-status', role: 'status' });
    const detail = h('div', { class: 'noc-device-detail' });
    const deviceSelect = h('select', { id: 'noc-device', onChange: event => selectDevice(event.target.value) },
      scenario.devices.filter(device => device.terminal).map(device => h('option', { value: device.id }, device.id)));
    const deviceList = new Map(scenario.devices.map(device => [device.id, device]));
    const nodeButtons = new Map();
    const edgeElements = new Map();
    const path = h('ol', { class: 'noc-path', 'aria-label': 'Equipamentos e enlaces' });
    const links = scenario.links;
    const linear = links.length > 0 && links.length === scenario.devices.length - 1 &&
      links.every((link, index) => index === 0 || links[index - 1].to === link.from);
    const pathDevices = linear ? [links[0].from, ...links.map(link => link.to)].map(id => deviceList.get(id)) : scenario.devices;
    for (const [index, device] of pathDevices.entries()) {
      const node = h('button', {
        type: 'button', class: 'noc-node', 'data-device': device.id, 'aria-controls': 'noc-node-details',
        onClick: () => selectDevice(device.id)
      }, h('span', { class: 'noc-node-symbol', 'aria-hidden': 'true' }),
      h('b', null, device.id), h('span', { class: 'noc-node-state' }));
      nodeButtons.set(device.id, node);
      const link = linear && links[index];
      if (link) {
        const edge = h('span', { class: 'noc-edge', 'aria-hidden': 'true' });
        edgeElements.set(`${link.from}:${link.to}`, edge);
        path.append(h('li', null, node, edge));
      } else {
        path.append(h('li', null, node));
      }
    }
    detail.id = 'noc-node-details';
    const linkText = h('ul', { class: 'noc-link-list', 'aria-label': 'Leituras dos enlaces' });
    const topology = h('section', { class: 'noc-topology', 'aria-labelledby': 'noc-topology-title' },
      h('h3', { id: 'noc-topology-title' }, 'Topologia'), path, detail, linkText,
      h('p', { class: 'noc-hint' }, 'Os estados indicam impacto no serviço.'));

    const prompt = h('span', { id: 'noc-cli-prompt', class: 'noc-prompt', 'aria-live': 'polite' });
    const output = h('div', {
      class: 'noc-terminal-log', id: 'noc-terminal-log', role: 'log',
      'aria-label': 'Saída do terminal simulado', tabindex: '0'
    });
    const command = h('input', {
      id: 'noc-command', name: 'comando', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false',
      maxlength: '250', placeholder: 'Digite um comando', 'aria-describedby': 'noc-cli-prompt noc-cli-hint'
    });
    const undo = btn('Desfazer alteração', () => recordAction(session.undo()), 'small');
    const reset = btn('Reiniciar cenário', showReset, 'small');
    const confirmReset = btn('Confirmar reinício', restart, 'small');
    const cancelReset = btn('Cancelar', hideReset, 'small');
    const resetPanel = h('div', { class: 'noc-reset', hidden: true },
      h('p', null, 'O reinício apaga as evidências e o registro deste cenário.'), confirmReset, cancelReset);
    const evidence = h('div', { id: 'noc-evidence' });
    const hypothesis = h('select', {
      id: 'noc-hypothesis', onChange: event => {
        session.selectHypothesis(event.target.value);
        refresh();
      }
    }, h('option', { value: '', disabled: true }, 'Selecione a hipótese'), scenario.hypotheses.map(item =>
      h('option', { value: item.id }, item.label)));
    hypothesis.value = snap.hypothesis || '';
    const hypothesisField = h('div', { class: 'noc-hypothesis-field', hidden: true },
      h('label', { for: 'noc-hypothesis' }, 'Hipótese principal'), hypothesis);
    const hypothesisHint = h('p', { class: 'noc-hint' }, 'Colete duas evidências para registrar uma hipótese.');
    const notes = h('textarea', {
      id: 'noc-notes', maxlength: '2000', rows: '4', 'aria-describedby': 'noc-notes-help',
      onInput: event => {
        session.setNotes(event.target.value);
        snap = session.snapshot();
        updateAssessment();
      }
    });
    notes.value = snap.notes || '';
    const assessment = h('div', { id: 'noc-assessment', class: 'noc-assessment' });
    const resolution = h('div', { id: 'noc-resolution', class: 'noc-resolution', hidden: true });
    const revealHint = h('p', { class: 'noc-hint' },
      'A resolução fica disponível após duas evidências e uma hipótese, ou após a validação.');
    const reveal = btn('Consultar resolução', () => {
      const result = session.reveal();
      if (!result.ok) {
        status.textContent = result.output;
        return;
      }
      incident.resolutionOpen = true;
      refresh();
      resolution.focus();
    });
    reveal.setAttribute('aria-controls', 'noc-resolution');
    const report = btn('Baixar relatório', () => downloadReport(scenario, snap), 'small');

    const predefined = (label, commands) => h('details', { class: 'noc-command-list' },
      h('summary', null, label),
      h('ul', null, commands.map(item => h('li', null, h('button', {
        type: 'button', onClick() {
          selectDevice(item.device);
          command.value = item.command;
          command.focus();
        }
      }, h('span', null, item.device), h('code', null, item.command))))));

    function updateTerminal(shouldScroll = false) {
      if (shouldScroll) output.scrollTop = output.scrollHeight;
      deviceSelect.value = snap.device;
      if (prompt.textContent !== snap.prompt) prompt.textContent = snap.prompt;
      undo.disabled = !snap.canUndo;
    }

    function drawLine(entry) {
      return h('div', { class: 'noc-terminal-entry' },
        entry.command ? h('div', { class: 'noc-command-echo' }, entry.prompt, ' ', entry.command) : null,
        entry.output ? h('pre', null, entry.output) : null);
    }

    function addEntry(entry) {
      if (incident.transcript.length >= 80) {
        incident.transcript.shift();
        output.firstChild.remove();
      }
      incident.transcript.push(entry);
      output.append(drawLine(entry));
    }

    function selectDevice(id) {
      incident.node = id;
      const device = deviceList.get(id);
      if (device.terminal) session.selectDevice(id);
      snap = session.snapshot();
      updateTerminal();
      updateTopology();
    }

    function updateTopology() {
      for (const [id, node] of nodeButtons) {
        const nodeState = snap.deviceStates[id];
        node.setAttribute('aria-pressed', String(incident.node === id));
        node.dataset.state = nodeState;
        node.lastChild.textContent = nodeState === 'affected' ? 'Afetado' : 'Ativo';
      }
      const device = deviceList.get(incident.node);
      detail.replaceChildren(h('strong', null, device.label),
        h('span', null, [device.role, device.address].filter(Boolean).join(' · ')));
      linkText.replaceChildren(...scenario.links.map(link => {
        const key = `${link.from}:${link.to}`;
        const state = snap.linkStates[key];
        if (linear) edgeElements.get(key).dataset.state = state;
        return h('li', null, h('span', { 'data-state': state }, state === 'affected' ? 'Afetado' : 'Ativo'),
          h('span', null, `${link.from} — ${link.to}`, link.label ? ` · ${link.label}` : ''));
      }));
    }

    function updateAssessment() {
      const evaluated = snap.assessment;
      if (evaluated) {
        assessment.replaceChildren(h('h3', null, 'Avaliação do atendimento'),
          h('p', null, h('strong', null, `${evaluated.score}/${evaluated.max}`), ' critérios cumpridos'),
          evaluated.assisted ? h('p', { class: 'noc-hint' }, 'Você consultou a resolução antes de concluir a validação.') : null,
          h('ul', null, evaluated.criteria.map(criterion => h('li', { 'data-passed': String(criterion.passed) },
            h('b', null, criterion.passed ? 'Cumprido' : 'Pendente'), h('span', null, criterion.label)))));
      } else {
        assessment.replaceChildren();
      }
      resolution.hidden = !evaluated || !incident.resolutionOpen;
      reveal.hidden = !resolution.hidden;
      revealHint.hidden = !resolution.hidden;
      reveal.disabled = !snap.canReveal;
      reveal.setAttribute('aria-expanded', String(!resolution.hidden));
      if (!resolution.hidden && !resolution.hasChildNodes()) {
        resolution.replaceChildren(h('h3', null, 'Resolução comentada'),
          h('p', null, evaluated.resolution),
          h('a', { href: scenario.reference.url, target: '_blank', rel: 'noopener noreferrer' }, scenario.reference.label));
      }
      if (resolution.hidden && resolution.hasChildNodes()) resolution.replaceChildren();
    }

    function refresh(shouldScroll = false) {
      snap = session.snapshot();
      phase.dataset.phase = snap.phase;
      if (phase.textContent !== phases[snap.phase]) phase.textContent = phases[snap.phase];
      evidence.replaceChildren(snap.evidence.length ? h('ul', { class: 'noc-evidence-list' }, snap.evidence.map(item =>
        h('li', null, h('strong', null, item.label), h('p', null, item.observation)))) :
        h('p', { class: 'muted' }, 'Colete observações no terminal antes da primeira alteração.'));
      hypothesisField.hidden = snap.evidence.length < 2 && !snap.hypothesis;
      hypothesisHint.hidden = !hypothesisField.hidden;
      updateTopology();
      updateTerminal(shouldScroll);
      updateAssessment();
      updateQueue();
    }

    function recordAction(result) {
      addEntry({ output: result.output });
      refresh(true);
    }

    function runCommand(event) {
      event.preventDefault();
      const value = command.value.trim();
      if (!value) return;
      if (incident.history.length >= 80) incident.history.shift();
      incident.history.push(value);
      commandIndex = incident.history.length;
      const before = snap.prompt;
      const result = session.execute(value);
      addEntry({ prompt: before, command: value, output: result.output });
      command.value = '';
      refresh(true);
      command.focus();
    }

    command.addEventListener('keydown', event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      if (!incident.history.length) return;
      event.preventDefault();
      commandIndex += event.key === 'ArrowUp' ? -1 : 1;
      commandIndex = Math.max(0, Math.min(commandIndex, incident.history.length));
      command.value = incident.history[commandIndex] || '';
    });

    function showReset() {
      resetPanel.hidden = false;
      reset.setAttribute('aria-expanded', 'true');
      confirmReset.focus();
    }

    function hideReset() {
      resetPanel.hidden = true;
      reset.setAttribute('aria-expanded', 'false');
      reset.focus();
    }

    function restart() {
      const result = session.reset();
      snap = session.snapshot();
      incident.node = snap.device;
      incident.history = [];
      incident.transcript = [];
      incident.resolutionOpen = false;
      output.replaceChildren();
      commandIndex = 0;
      command.value = '';
      hypothesis.value = '';
      notes.value = '';
      status.textContent = result.output;
      refresh();
      hideReset();
    }

    resetPanel.id = 'noc-reset';
    reset.setAttribute('aria-controls', resetPanel.id);
    reset.setAttribute('aria-expanded', 'false');
    resolution.tabIndex = -1;

    const terminal = h('section', { class: 'noc-terminal', 'aria-labelledby': 'noc-terminal-title' },
      h('div', { class: 'noc-terminal-head' },
        h('h3', { id: 'noc-terminal-title' }, 'Console didático · Cisco IOS'),
        h('div', { class: 'noc-device-select' }, h('label', { for: 'noc-device' }, 'Equipamento'), deviceSelect)),
      h('p', { class: 'noc-hint' }, 'Modelo de comandos inspirado no Cisco IOS. As saídas são geradas pelo cenário no navegador.'),
      h('div', { class: 'noc-console' }, output,
        h('form', { class: 'noc-cli-form', onSubmit: runCommand },
          h('label', { for: 'noc-command', class: 'sr-only' }, 'Comando'), prompt, command,
          h('button', { type: 'submit' }, 'Executar'))),
      h('p', { id: 'noc-cli-hint', class: 'noc-hint' },
        'Para consultar os comandos disponíveis no modo atual, digite ', h('code', null, '?'), ' para ver os comandos do modo atual.'),
      h('div', { class: 'noc-terminal-actions' }, undo, reset), resetPanel, status,
      h('details', null, h('summary', null, 'Consultar dicas do incidente'),
        h('div', { class: 'noc-guides' }, predefined('Comandos de investigação', scenario.diagnostics),
          predefined('Comandos de validação', scenario.validation))));

    const investigation = h('section', { class: 'noc-investigation', 'aria-labelledby': 'noc-investigation-title' },
      h('h3', { id: 'noc-investigation-title' }, 'Evidências coletadas'), evidence,
      hypothesisHint, hypothesisField);
    const handoff = h('section', { class: 'noc-handoff', 'aria-labelledby': 'noc-handoff-title' },
      h('h3', { id: 'noc-handoff-title' }, 'Documentação'),
      h('label', { for: 'noc-notes' }, 'Registro do atendimento'), notes,
      h('p', { class: 'noc-hint', id: 'noc-notes-help' },
        'Descreva evidências, mudança e validação. O rascunho fica disponível nesta sessão.'), report);
    const feedback = h('section', { class: 'noc-feedback', 'aria-label': 'Avaliação e resolução' }, assessment,
      h('div', { class: 'noc-resolve-actions' }, reveal, revealHint),
      resolution);

    workspace.replaceChildren(
      h('header', { class: 'noc-ticket-head' },
        h('div', { class: 'noc-ticket-meta' },
          h('span', { class: 'noc-ticket-id' }, `${scenario.ticket}`),
          h('span', { class: `noc-priority noc-${scenario.severity.toLowerCase()}` },
            `${scenario.severity} · ${priorities[scenario.severity] || scenario.severity}`), phase),
        title, h('p', { class: 'noc-context' }, scenario.context),
        h('div', { class: 'noc-alert' }, h('strong', null, 'Alerta inicial'),
          h('p', null, `${scenario.time} · ${scenario.site} · ${scenario.alert}`)),
        h('dl', { class: 'noc-brief' },
          h('div', null, h('dt', null, 'Impacto'), h('dd', null, scenario.impact)),
          h('div', null, h('dt', null, 'Objetivo'), h('dd', null, scenario.objective)))),
      h('div', { class: 'noc-tools' }, topology, terminal),
      h('div', { class: 'noc-casebook' }, investigation, handoff), feedback);
    output.append(...incident.transcript.map(drawLine));
    refresh();
    requestAnimationFrame(() => updateTerminal(true));
    return title;
  }
})();
