#!/usr/bin/env node
import { Command } from 'commander';
import path        from 'path';
import chalk       from 'chalk';
import { loadConfig }    from './config/loader.js';
import { probeServices } from './core/service-probe.js';
import { runL1 }         from './analysers/l1/index.js';
import { runL2 }         from './analysers/l2/index.js';
import { runL3 }         from './analysers/l3/index.js';
import { runL4 }         from './analysers/l4/index.js';
import { runAI }         from './analysers/ai/index.js';
import { writeReport }   from './report/index.js';
import { Finding, Status } from './core/types.js';

const STATUS_ICON: Record<Status, string> = {
  Pass:    chalk.green('✅'),
  Warn:    chalk.yellow('⚠️ '),
  Fail:    chalk.red('❌'),
  Skipped: chalk.grey('⏭️ '),
};

const program = new Command();

program
  .name('qa-scan')
  .description('QA Scanner — static + runtime quality analysis across 4 levels + AI')
  .version('2.0.0')
  .option('-c, --config <path>',  'path to config JSON file', 'qa-scanner.config.json')
  .option('-o, --output <dir>',   'output directory (overrides config)')
  .option('--no-l1',              'skip Level 1 — Code & Repository')
  .option('--no-l2',              'skip Level 2 — Security')
  .option('--no-l3',              'skip Level 3 — API / Backend')
  .option('--no-l4',              'skip Level 4 — UI / Browser')
  .option('--no-ai',              'skip AI-assisted code review')
  .option('--quiet',              'suppress per-finding output; show summary only')
  .action(async (opts) => {
    console.log(chalk.bold.blue('\n🔍  QA Scanner v2.0.0\n'));

    // ── Load config ───────────────────────────────────────────────────────────
    let config;
    try {
      config = loadConfig(path.resolve(opts.config));
    } catch (e) {
      console.error(chalk.red(`\n❌  ${(e as Error).message}\n`));
      process.exit(1);
    }

    const targetDir = config.targetDir;
    const outputDir = opts.output ? path.resolve(opts.output) : config.outputDir;

    console.log(`  Target : ${chalk.cyan(targetDir)}`);
    console.log(`  Output : ${chalk.cyan(outputDir)}\n`);

    // ── Probe services ────────────────────────────────────────────────────────
    const serviceNames = Object.keys(config.services);
    if (serviceNames.length > 0) {
      console.log(chalk.bold('Probing services…'));
      const serviceStatus = await probeServices(config.services);
      for (const [name, up] of Object.entries(serviceStatus)) {
        const icon = up ? chalk.green('●') : chalk.yellow('○');
        console.log(`  ${icon} ${name.padEnd(12)} ${up ? chalk.green('reachable') : chalk.yellow('unreachable')}  ${config.services[name]}`);
      }
      console.log('');
      (config as Record<string,unknown>)['_serviceStatus'] = serviceStatus;
    }

    const serviceStatus: Record<string, boolean> =
      (config as Record<string,unknown>)['_serviceStatus'] as Record<string,boolean> ?? {};

    // ── Run levels ────────────────────────────────────────────────────────────
    const allFindings: Finding[] = [];

    type Runner = [string, () => Promise<Finding[]>];
    const runners: Runner[] = [];

    if (opts.l1 !== false) runners.push(['L1 — Code & Repository', () => runL1(config, targetDir)]);
    if (opts.l2 !== false) runners.push(['L2 — Security',          () => runL2(config, targetDir, serviceStatus)]);
    if (opts.l3 !== false) runners.push(['L3 — API / Backend',     () => runL3(config, targetDir, serviceStatus)]);
    if (opts.l4 !== false) runners.push(['L4 — UI / Browser',      () => runL4(config, serviceStatus)]);
    if (opts.ai !== false) runners.push(['AI — Code Review',        () => runAI(config, targetDir)]);

    for (const [label, runner] of runners) {
      console.log(chalk.bold(`Running ${label}…`));
      try {
        const findings = await runner();
        allFindings.push(...findings);
        if (!opts.quiet) {
          for (const f of findings) {
            console.log(`  ${STATUS_ICON[f.status]} [${f.severity.padEnd(8)}] ${f.finding}`);
          }
        }
      } catch (e) {
        console.error(chalk.red(`  ❌  Level runner threw unexpectedly: ${(e as Error).message}`));
      }
      console.log('');
    }

    // ── Write report ──────────────────────────────────────────────────────────
    const stack = (config.stack ?? 'auto-detected');
    const result = writeReport(allFindings, targetDir, stack, outputDir, config.outputFormat);

    // ── Print summary ─────────────────────────────────────────────────────────
    const { byStatus, bySeverity } = result.summary;
    console.log(chalk.bold('─── Summary ───────────────────────────────────────'));
    console.log(
      `  ${chalk.green(`✅ Pass: ${byStatus.Pass}`)}  ` +
      `${chalk.yellow(`⚠️  Warn: ${byStatus.Warn}`)}  ` +
      `${chalk.red(`❌ Fail: ${byStatus.Fail}`)}  ` +
      `${chalk.grey(`⏭️  Skipped: ${byStatus.Skipped}`)}`
    );
    if (bySeverity.Critical > 0) {
      console.log(chalk.red.bold(`\n  ⛔  ${bySeverity.Critical} Critical finding(s) require immediate attention.`));
    }
    console.log(`\n  Report written to: ${chalk.cyan(outputDir)}\n`);

    process.exit(byStatus.Fail > 0 ? 1 : 0);
  });

program.parse();
