/* Motor da Central de Operações. O estado pertence exclusivamente à sessão em memória. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NocEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const promptModes = { exec: '', config: '(config)', interface: '(config-if)', router: '(config-router)' };

  function create(scenario) {
    const defaultDevice = scenario.defaultDevice;
    let device, mode, context, config, changes, evidence, validations, hypothesis, notes, revealed;
    let madeChange, revealedBeforeVerification;

    function prompt() { return `${device}${promptModes[mode]}#`; }
    function reply(ok, output) { return { ok, output, prompt: prompt() }; }

    function reset() {
      device = defaultDevice;
      mode = 'exec';
      context = '';
      config = scenario.initialConfig;
      changes = [];
      evidence = new Map();
      validations = new Set();
      hypothesis = null;
      notes = '';
      revealed = false;
      madeChange = false;
      revealedBeforeVerification = false;
      return reply(true, 'Cenário reiniciado.');
    }

    function phase(state) {
      if (!state.corrected) return 'open';
      return scenario.validation.every(check => validations.has(check.key)) ? 'verified' : 'corrected';
    }

    function canReveal(currentPhase) {
      return currentPhase === 'verified' || (evidence.size >= 2 && hypothesis !== null);
    }

    function assessment(currentPhase) {
      const criteria = [
        { label: scenario.assessmentEvidence.label, passed: scenario.assessmentEvidence.ids.every(id => evidence.has(id)) },
        { label: 'Hipótese compatível com o estado inicial', passed: hypothesis === scenario.correctHypothesis },
        { label: 'Conectividade restabelecida nos limites do cenário', passed: currentPhase !== 'open' },
        { label: 'Validação de estado e de conectividade após a correção', passed: currentPhase === 'verified' },
        { label: 'Registro de atendimento preenchido (mínimo de 40 caracteres)', passed: notes.trim().length >= 40 }
      ];
      return {
        criteria,
        score: criteria.filter(criterion => criterion.passed).length,
        max: criteria.length,
        assisted: revealedBeforeVerification,
        resolution: scenario.resolution
      };
    }

    function snapshot() {
      const state = scenario.derive(config);
      const currentPhase = phase(state);
      return {
        device, prompt: prompt(), phase: currentPhase, hypothesis, notes,
        deviceStates: state.deviceStates,
        linkStates: state.linkStates,
        evidence: Array.from(evidence.values(), item => ({ ...item })),
        canUndo: changes.length > 0,
        canReveal: !revealed && canReveal(currentPhase),
        assessment: revealed || currentPhase === 'verified' ? assessment(currentPhase) : null
      };
    }

    function selectDevice(id) {
      if (!scenario.devices.some(candidate => candidate.id === id && candidate.terminal)) {
        return reply(false, 'Equipamento sem terminal no cenário.');
      }
      if (device !== id) {
        device = id;
        mode = 'exec';
        context = '';
      }
      return reply(true, '');
    }

    function selectHypothesis(id) {
      if (!scenario.hypotheses.some(item => item.id === id)) return reply(false, 'Hipótese inválida.');
      hypothesis = id;
      return reply(true, 'Hipótese registrada.');
    }

    function setNotes(value) {
      if (typeof value !== 'string') return reply(false, 'Registro inválido.');
      notes = value.slice(0, 2000);
      return reply(true, 'Registro atualizado.');
    }

    function reveal() {
      if (revealed) return reply(true, 'Resolução disponível.');
      const currentPhase = phase(scenario.derive(config));
      if (!canReveal(currentPhase)) return reply(false, 'Registre duas evidências e uma hipótese para consultar a resolução.');
      revealed = true;
      revealedBeforeVerification = currentPhase !== 'verified';
      return reply(true, 'Resolução disponível.');
    }

    function undo() {
      if (!changes.length) return reply(false, 'Nenhuma alteração para desfazer.');
      config = changes.pop();
      validations.clear();
      return reply(true, 'Última alteração de configuração desfeita. Execute as verificações novamente.');
    }

    function executeRead(command) {
      const state = scenario.derive(config);
      const result = scenario.read({ command, device, config, state });
      if (!result) return reply(false, '% Comando indisponível neste equipamento. Digite ? para ver os comandos.');
      if (result.evidence && !madeChange) evidence.set(result.evidence.id, result.evidence);
      if (state.corrected) {
        const check = scenario.validation.find(item => item.device === device && item.command === command);
        if (check) validations.add(check.key);
      }
      return reply(true, result.output);
    }

    function enterContext(command) {
      const [type, ...parts] = command.split(' ');
      const value = parts.join(' ');
      const contexts = scenario.configModes[device] || {};
      const aliases = type === 'interface' || type === 'router' ? contexts[type] : null;
      if (!aliases || !Object.prototype.hasOwnProperty.call(aliases, value)) {
        return reply(false, '% Contexto indisponível neste equipamento.');
      }
      mode = type;
      context = aliases[value];
      return reply(true, '');
    }

    function executeConfig(command) {
      const result = scenario.change({ command, device, mode, context, config });
      if (!result) return reply(false, '% Comando indisponível neste modo. Digite ? para ver os comandos.');
      if (result.error) return reply(false, result.error);
      if (Object.keys(result.config).some(key => result.config[key] !== config[key])) {
        changes.push(config);
        config = result.config;
        validations.clear();
        madeChange = true;
      }
      return reply(true, result.output || '');
    }

    function help() {
      const commands = scenario.help[mode];
      const common = mode === 'exec' ? ['configure terminal'] : ['exit', 'end', 'do <comando de consulta>'];
      return reply(true, `Comandos deste cenário\n${commands.concat(common).join('\n')}`);
    }

    function execute(input) {
      if (typeof input !== 'string' || input.length > 250 || /[\r\n]/.test(input)) {
        return reply(false, '% Digite um comando por vez (até 250 caracteres).');
      }
      const command = input.trim().toLowerCase().replace(/\s+/g, ' ');
      if (!command) return reply(true, '');
      if (command === '?') return help();
      if (mode === 'exec') {
        if (command === 'enable') return reply(true, '');
        if (command === 'configure terminal' || command === 'conf t') {
          mode = 'config';
          return reply(true, 'Enter configuration commands, one per line. End with CNTL/Z.');
        }
        return executeRead(command);
      }
      if (command === 'exit' || command === 'end') {
        mode = command === 'end' || mode === 'config' ? 'exec' : 'config';
        context = '';
        return reply(true, '');
      }
      if (command.startsWith('do ')) return executeRead(command.slice(3));
      if (mode === 'config') return enterContext(command);
      return executeConfig(command);
    }

    reset();
    return { snapshot, execute, selectDevice, selectHypothesis, setNotes, reveal, undo, reset };
  }

  return { create };
});
