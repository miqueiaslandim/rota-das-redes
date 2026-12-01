import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import axe from 'axe-core';
import { chromium, firefox, webkit } from 'playwright';

const baseline = Boolean(process.env.RR_BASELINE_ROOT);
const root = resolve(process.env.RR_BASELINE_ROOT || fileURLToPath(new URL('..', import.meta.url)));
const browserName = process.env.BROWSER || 'chromium';
const engines = { chromium, firefox, webkit };
const mime = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
const timeout = 45_000;
const targets = [
  ['Trilha', 'Estude redes no seu ritmo.'],
  ['Treinar', 'Treinar'],
  ['Labs', 'Laboratórios guiados'],
  ['Recursos', 'Recursos'],
  ['Comandos', 'Cartão de comandos'],
  ['PCAP', 'Analisador de captura (PCAP)'],
  ['Método', 'Método de estudo infalível'],
  ['Sobre', 'Sobre a Rota das Redes'],
];

let server;
let browser;
let origin;

before(async () => {
  assert.ok(engines[browserName], `Navegador desconhecido: ${browserName}`);
  server = createServer(async (req, res) => {
    // Restrinja o servidor de teste aos arquivos estáticos do aplicativo.
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const path = pathname === '/' ? '/index.html' : pathname;
    if (!/^\/(index\.html|(?:css|js)\/[a-z\d-]+\.(?:css|js))$/.test(path)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(join(root, path));
      res.writeHead(200, { 'Content-Type': mime[path.split('.').at(-1)] + '; charset=utf-8' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;
  const executablePath = browserName === 'chromium' ? process.env.CHROMIUM_PATH : undefined;
  browser = await engines[browserName].launch({ executablePath });
});

after(async () => {
  await browser?.close();
  if (server?.listening) await new Promise((done) => server.close(done));
});

async function withPage(viewport, run) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  try {
    // O bloqueio dos recursos externos torna os testes independentes da rede.
    // Os eventos de requisição ainda reportam tentativas após a carga.
    await context.route('**/*', (route) => (
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
    ));
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await run(page, context);
    assert.deepEqual(errors, [], 'A página deve renderizar sem exceções');
  } finally {
    await context.close();
  }
}

function topNav(page) {
  return page.getByRole('navigation', { name: 'Seções' });
}

async function go(page, button, heading) {
  await topNav(page).getByRole('button', { name: button, exact: true }).click();
  await page.getByRole('heading', { name: heading, level: 1, exact: true }).waitFor();
}

async function assertFits(page, label) {
  const limits = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  assert.ok(limits.content <= limits.viewport + 1, `${label}: ${JSON.stringify(limits)}`);
}

for (const width of [1440, 390]) {
  test(`Rotas originais e fluxos principais em ${width}px`, { timeout }, async () => {
    await withPage({ width, height: 900 }, async (page) => {
      await page.goto(origin);
      for (const [button, heading] of targets) {
        await go(page, button, heading);
        await assertFits(page, button);
        assert.equal(await topNav(page).locator('[aria-current="page"]').innerText(), button);
      }
      await go(page, 'Trilha', targets[0][1]);
      assert.equal(await page.locator('.st-head').count(), 36);
      await go(page, 'Treinar', 'Treinar');
      await page.getByRole('button', { name: 'CCNA', exact: true }).click();
      for (const name of ['Subnetting', 'Calculadora', 'VLSM', 'IPv6', 'Quiz', 'Tickets']) {
        const tab = page.getByRole('tab', { name, exact: true });
        await tab.click();
        assert.equal(await tab.getAttribute('aria-selected'), 'true');
        await assertFits(page, name);
      }
      await go(page, 'Labs', targets[2][1]);
      const labs = page.locator('button[id^="lh-"]');
      assert.equal(await labs.count(), 10);
      await labs.first().click();
      await page.getByRole('heading', { name: 'Verificação do laboratório' }).waitFor();
      await assertFits(page, 'Laboratório expandido');
      await go(page, 'Recursos', 'Recursos');
      for (const name of ['Canais e podcasts', 'Simuladores e ferramentas', 'CCIE Enterprise (oficial Cisco)', 'Cursos gratuitos']) {
        const tab = page.getByRole('tab', { name, exact: true });
        await tab.click();
        assert.equal(await tab.getAttribute('aria-selected'), 'true');
      }
      await go(page, 'Comandos', targets[4][1]);
      await page.getByRole('searchbox', { name: 'Buscar' }).fill('ospf');
      assert.ok(await page.getByText(/show ip ospf neighbor/).first().isVisible());
      await go(page, 'Método', targets[6][1]);
      await page.getByRole('button', { name: 'Iniciar', exact: true }).click();
      await page.getByRole('button', { name: 'Pausar', exact: true }).click();
      await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
    });
  });
}

function syntheticCapture() {
  // Um quadro Ethernet com datagrama UDP entre endereços de documentação.
  const frame = Buffer.from('02000000000202000000000108004500001c0001000040110000c0000201c00002029c409c4100080000', 'hex');
  const pcap = Buffer.alloc(24 + 16);
  pcap.writeUInt32LE(0xa1b2c3d4, 0);
  pcap.writeUInt16LE(2, 4);
  pcap.writeUInt16LE(4, 6);
  pcap.writeUInt32LE(65535, 16);
  pcap.writeUInt32LE(1, 20);
  pcap.writeUInt32LE(1, 24);
  pcap.writeUInt32LE(frame.length, 32);
  pcap.writeUInt32LE(frame.length, 36);
  return Buffer.concat([pcap, frame]);
}

test('A análise de um arquivo PCAP sintético funciona offline e sem requisições após a carga', { timeout }, async () => {
  await withPage({ width: 390, height: 844 }, async (page, context) => {
    await page.goto(`${origin}/#pcap`, { waitUntil: 'load' });
    const requests = [];
    page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));
    await context.setOffline(true);
    await page.getByLabel('Escolher arquivo de captura').setInputFiles({
      name: 'udp-sintetico.pcap', mimeType: 'application/vnd.tcpdump.pcap', buffer: syntheticCapture(),
    });
    await page.getByRole('heading', { name: 'Resumo de udp-sintetico.pcap' }).waitFor();
    assert.ok(await page.getByText('192.0.2.1', { exact: true }).first().isVisible());
    const report = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar relatório (.txt)', exact: true }).click();
    assert.equal((await report).suggestedFilename(), 'relatorio-captura.txt');
    assert.deepEqual(requests, []);
  });
});

async function runAxe(page, selector) {
  await page.evaluate(axe.source);
  return page.evaluate(async (scope) => {
    const result = await axe.run(scope, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
    return result.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => target) }));
  }, selector);
}

const scenarios = [
  {
    id: 'ospf-timers', ticket: 'INC-101', title: 'ERP indisponível na filial',
    observations: [
      ['R-CPS', 'show ip ospf interface g0/0', /Hello 5, Dead 20/],
      ['R-SP', 'show ip ospf interface g0/0', /Hello 10, Dead 40/],
    ],
    hypothesis: 'hello-dead',
    repair: ['R-CPS', ['configure terminal', 'interface g0/0', 'ip ospf hello-interval 10', 'ip ospf dead-interval 40', 'end']],
    validation: ['R-CPS', 'show ip ospf neighbor', /FULL\/DR/, 'ping 198.51.100.10'],
  },
  {
    id: 'vlan-trunk', ticket: 'INC-102', title: 'PDVs sem comunicação entre switches',
    observations: [
      ['SW-A', 'show interfaces trunk', /Vlans allowed on trunk[\s\S]*10/],
      ['SW-B', 'show interfaces trunk', /Vlans allowed on trunk[\s\S]*10,20/],
    ],
    hypothesis: 'allowed-vlan',
    repair: ['SW-A', ['configure terminal', 'interface gi1/0/24', 'switchport trunk allowed vlan add 20', 'end']],
    validation: ['SW-A', 'show interfaces trunk', /Vlans allowed on trunk[\s\S]*10,20/, 'ping 192.0.2.3'],
  },
  {
    id: 'bgp-next-hop', ticket: 'INC-103', title: 'Prefixo do parceiro inalcançável',
    observations: [
      ['CORE-1', 'show ip bgp 203.0.113.0/24', /inaccessible/i],
      ['CORE-1', 'show ip route 192.0.2.1', /Network not in table/],
    ],
    hypothesis: 'unreachable-next-hop',
    repair: ['EDGE-1', ['configure terminal', 'router bgp 65010', 'neighbor 10.0.12.2 next-hop-self', 'end']],
    validation: ['CORE-1', 'show ip route 203.0.113.1', /10\.0\.12\.1/, 'ping 203.0.113.1'],
  },
];

const screenshotDir = process.env.RR_QA_SCREENSHOTS;

async function screenshot(page, name, fullPage = false) {
  if (screenshotDir && browserName === 'chromium') await page.screenshot({ path: join(screenshotDir, name), fullPage });
}

async function withinNoc(page) {
  await page.goto(`${origin}/#noc`);
  await page.getByRole('heading', { level: 1, name: 'Central de Operações' }).waitFor();
  assert.equal(await page.locator('[data-incident]').count(), 3);
}

async function command(page, line) {
  const input = page.getByRole('textbox', { name: 'Comando', exact: true });
  await input.fill(line);
  await input.press('Enter');
  assert.equal(await input.inputValue(), '');
  return page.locator('#noc-terminal-log .noc-terminal-entry').last().innerText();
}

function selectDevice(page, device) {
  return page.getByLabel('Equipamento', { exact: true }).selectOption(device);
}

for (const [index, scenario] of scenarios.entries()) {
  test(`NOC · ${scenario.title} · da triagem à validação, com reversão`, { timeout, skip: baseline }, async () => {
    const isDesktop = index !== 1;
    await withPage({ width: isDesktop ? 1440 : 375, height: isDesktop ? 1000 : 960 }, async (page) => {
      await withinNoc(page);
      const item = page.locator(`[data-incident="${scenario.id}"]`);
      await item.click();
      assert.equal(await item.getAttribute('aria-pressed'), 'true');
      await page.getByRole('heading', { name: scenario.title, level: 2 }).waitFor();
      await assertFits(page, scenario.title);
      if (index <= 1 && screenshotDir) {
        await page.evaluate(() => scrollTo(0, 0));
        await screenshot(page, index === 0 ? 'noc-desktop.png' : 'noc-mobile.png', index === 0);
      }
      const phase = page.locator('#noc-phase');
      const reveal = page.getByRole('button', { name: 'Consultar resolução', exact: true });
      assert.equal(await phase.innerText(), 'Em aberto');
      assert.ok(await page.getByRole('heading', { name: 'Console didático · Cisco IOS' }).isVisible());
      assert.ok(await page.locator('#noc-hypothesis').isHidden());
      assert.ok(await page.getByText('Comandos de investigação', { exact: true }).isHidden());
      assert.ok(await reveal.isDisabled());
      assert.equal(await page.getByRole('heading', { name: 'Resolução comentada' }).count(), 0);

      const [target, verify, verifiedOutput, ping] = scenario.validation;
      await selectDevice(page, target);
      assert.match(await command(page, ping), /Success rate is 0 percent/);
      for (const [device, line, output] of scenario.observations) {
        // O inventário é também um seletor de equipamento.
        await page.locator(`[data-device="${device}"]`).click();
        assert.equal(await page.getByLabel('Equipamento', { exact: true }).inputValue(), device);
        assert.match(await command(page, line), output);
      }
      assert.ok(await page.locator('#noc-evidence li').count() >= 2);
      assert.ok(await reveal.isDisabled(), 'A hipótese faz parte da triagem antes da resolução');
      await page.getByLabel('Hipótese principal').selectOption(scenario.hypothesis);
      assert.ok(await reveal.isEnabled());
      const notes = 'Comparei as leituras dos equipamentos, apliquei a mudança no ponto afetado e validei estado e conectividade.';
      await page.getByLabel('Registro do atendimento').fill(notes);

      const [operator, changes] = scenario.repair;
      await selectDevice(page, operator);
      for (const line of changes) await command(page, line);
      assert.equal(await phase.innerText(), 'Aguardando validação');
      await selectDevice(page, target);
      assert.match(await command(page, verify), verifiedOutput);
      assert.equal(await phase.innerText(), 'Aguardando validação');
      assert.match(await command(page, ping), /Success rate is 100 percent/);
      assert.equal(await phase.innerText(), 'Validado');
      assert.equal(await page.locator('#noc-assessment li[data-passed="false"]').count(), 0);
      assert.equal(await page.locator('#noc-assessment li[data-passed="true"]').count(), 5);
      await assertFits(page, 'Estado validado');
      if (index === 0 && screenshotDir) {
        await page.evaluate(() => scrollTo(0, 0));
        await screenshot(page, 'noc-validado.png', true);
      } else if (index === 1 && screenshotDir) {
        await page.locator('.noc-terminal').evaluate((element) => element.scrollIntoView({ block: 'center' }));
        await screenshot(page, 'noc-mobile-terminal.png');
      }

      await reveal.click();
      await page.getByRole('heading', { name: 'Resolução comentada' }).waitFor();
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Baixar relatório', exact: true }).click();
      const report = await download;
      assert.equal(report.suggestedFilename(), `${scenario.ticket.toLowerCase()}-atendimento.txt`);
      assert.ok((await readFile(await report.path(), 'utf8')).includes(notes));

      await page.getByRole('button', { name: 'Desfazer alteração', exact: true }).click();
      assert.equal(await phase.innerText(), 'Em aberto');
      await selectDevice(page, target);
      assert.match(await command(page, ping), /Success rate is 0 percent/);
      await page.getByRole('button', { name: 'Reiniciar cenário', exact: true }).click();
      const confirm = page.getByRole('button', { name: 'Confirmar reinício', exact: true });
      assert.ok(await confirm.evaluate((element) => document.activeElement === element));
      await confirm.press('Enter');
      assert.equal(await phase.innerText(), 'Em aberto');
      assert.equal(await page.getByLabel('Registro do atendimento').inputValue(), '');
      assert.equal(await page.locator('#noc-evidence li').count(), 0);
      assert.ok(await reveal.isDisabled());
    });
  });
}

test('Navegação por teclado e verificação automatizada de acessibilidade', { timeout, skip: baseline }, async () => {
  await withPage({ width: 375, height: 844 }, async (page) => {
    await page.goto(origin);
    const central = topNav(page).getByRole('button', { name: 'Central de Operações', exact: true });
    await central.focus();
    await central.press('Enter');
    await page.getByRole('heading', { name: 'Central de Operações', level: 1 }).waitFor();
    assert.ok(await central.evaluate((element) => document.activeElement === element));
    const skip = page.getByRole('link', { name: 'Ir para o conteúdo', exact: true });
    await skip.focus();
    await skip.press('Enter');
    assert.equal(new URL(page.url()).hash, '#noc');
    assert.ok(await page.locator('main#app').evaluate((element) => document.activeElement === element));
    const item = page.locator('[data-incident="vlan-trunk"]');
    await item.focus();
    await item.press('Enter');
    assert.ok(await page.locator('#noc-incident-title').evaluate((element) => document.activeElement === element));
    await command(page, 'show interfaces trunk');
    const terminal = page.getByLabel('Comando', { exact: true });
    await terminal.press('ArrowUp');
    assert.equal(await terminal.inputValue(), 'show interfaces trunk');
    await terminal.press('ArrowDown');
    assert.equal(await terminal.inputValue(), '');
    assert.deepEqual(await runAxe(page, '#app'), []);
    await go(page, 'Sobre', targets[7][1]);
    assert.deepEqual(await runAxe(page, '#dados-de-estudo'), []);
    await go(page, 'Recursos', 'Recursos');
    assert.deepEqual(await runAxe(page, '#app'), []);
  });
});

const progressKey = 'rota-das-redes:v1';

function progressRaw(page) {
  return page.evaluate((key) => localStorage.getItem(key), progressKey);
}

async function chooseBackup(page, json) {
  await page.getByLabel('Arquivo de backup').setInputFiles({
    name: 'backup-teste.json', mimeType: 'application/json', buffer: Buffer.from(json),
  });
  await page.getByRole('button', { name: 'Restaurar backup', exact: true }).click();
}

async function downloadBytes(page, button) {
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: button, exact: true }).click();
  const download = await event;
  return readFile(await download.path(), 'utf8');
}

test('Arquivo corrompido preservado, exportação, restauração e conflito entre abas', { timeout, skip: baseline }, async () => {
  await withPage({ width: 390, height: 844 }, async (page, context) => {
    const corrupt = '{"quiz":';
    await page.goto(origin);
    await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [progressKey, corrupt]);
    await page.reload();
    assert.match(await page.locator('#storage-status').innerText(), /dados originais foram preservados/);
    await go(page, 'Treinar', 'Treinar');
    await page.getByRole('button', { name: 'Zerar placar' }).click();
    assert.equal(await progressRaw(page), corrupt);
    await go(page, 'PCAP', targets[5][1]);
    await page.getByRole('button', { name: 'Ver com uma captura de exemplo' }).click();
    await page.getByRole('heading', { name: 'Resumo de captura-de-exemplo.pcap' }).waitFor();
    assert.equal(await progressRaw(page), corrupt);
    await go(page, 'Sobre', targets[7][1]);
    assert.equal(await downloadBytes(page, 'Exportar dados originais'), corrupt);
    const backup = await downloadBytes(page, 'Exportar backup');
    assert.equal(JSON.parse(backup).state.pcapN, 1);

    const other = await context.newPage();
    other.setDefaultTimeout(5_000);
    await other.goto(`${origin}/#sobre`);
    await chooseBackup(other, '{"quiz":{"best":null}}');
    await other.getByText('Arquivo de backup inválido ou incompatível.').waitFor();
    assert.equal(await progressRaw(other), corrupt);
    await chooseBackup(other, backup);
    const confirm = other.getByRole('button', { name: 'Confirmar restauração', exact: true });
    await confirm.waitFor();
    assert.equal(await progressRaw(other), corrupt);
    await confirm.click();
    await other.getByText('Backup restaurado.').waitFor();
    assert.equal(JSON.parse(await progressRaw(other)).pcapN, 1);
    await page.getByText(/mudou em outra aba/).waitFor();
    await page.getByRole('button', { name: 'Recarregar progresso salvo', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar recarregamento', exact: true }).click();
    await page.getByText('Progresso salvo carregado.').waitFor();
    assert.ok(await page.locator('#storage-status').isHidden());
    await assertFits(page, 'Dados de estudo');
  });
});

test('Legado inválido não interrompe a página e legado válido preserva o progresso', { timeout, skip: baseline }, async () => {
  await withPage({ width: 390, height: 844 }, async (page, context) => {
    const legacyInvalid = '{"labs":null,"trainer":null,"gm":{"badges":null},"quiz":{"best":null}}';
    await page.goto(origin);
    await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [progressKey, legacyInvalid]);
    await page.reload();
    await page.getByRole('heading', { name: targets[0][1] }).waitFor();
    await go(page, 'Labs', targets[2][1]);
    await go(page, 'Treinar', targets[1][1]);
    await page.getByRole('tab', { name: 'Quiz', exact: true }).click();
    assert.equal(await progressRaw(page), legacyInvalid);

    // Outra aba com o mesmo origin recebe a troca quando não há alterações locais.
    const other = await context.newPage();
    await other.goto(origin);
    const legacyValid = '{"pcapN":2,"gm":{"xp":42}}';
    await other.evaluate(([key, raw]) => localStorage.setItem(key, raw), [progressKey, legacyValid]);
    await page.getByRole('button', { name: /42 XP. Abrir conquistas/ }).waitFor();
    assert.ok(await page.locator('#storage-status').isHidden());
    assert.equal(await progressRaw(page), legacyValid);
  });
});
