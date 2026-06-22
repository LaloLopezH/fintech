import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = __dirname;

const W = 1400;
const H = 920;

const colors = {
  bg: '#f5f8fc',
  section: '#dce8f5',
  sectionStroke: '#7ba3c9',
  box: '#f5c842',
  boxStroke: '#c9a020',
  boxAlt: '#ffe8a8',
  server: '#eef4fb',
  serverStroke: '#5a8ab5',
  white: '#ffffff',
  text: '#1a2b3c',
  textMuted: '#4a6070',
  arrow: '#5a8ab5',
  legendOs: '#2e7d32',
  legendObs: '#1565c0',
};

function rect(x, y, w, h, fill, stroke, sw = 1.5, rx = 6) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function text(x, y, content, size = 13, weight = 'normal', anchor = 'start', fill = colors.text) {
  return `<text x="${x}" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(content)}</text>`;
}

function multiline(x, y, lines, size = 12, lh = 16, weight = 'normal', anchor = 'start') {
  return lines
    .map((line, i) => text(x, y + i * lh, line, size, weight, anchor))
    .join('\n');
}

function arrow(x1, y1, x2, y2) {
  const id = `arr-${x1}-${y1}-${x2}-${y2}`.replace(/\./g, '');
  return `
    <defs>
      <marker id="${id}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <polygon points="0 0, 8 4, 0 8" fill="${colors.arrow}"/>
      </marker>
    </defs>
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colors.arrow}" stroke-width="2" marker-end="url(#${id})"/>
  `;
}

function section(x, y, w, h, title) {
  return `
    ${rect(x, y, w, h, colors.section, colors.sectionStroke)}
    ${text(x + 12, y + 22, title, 14, 'bold')}
  `;
}

function innerBox(x, y, w, h, lines, fill = colors.box) {
  const boxH = Math.max(h, 18 + lines.length * 15);
  return `
    ${rect(x, y, w, boxH, fill, colors.boxStroke)}
    ${multiline(x + 10, y + 18, lines, 11.5, 15)}
  `;
}

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${colors.bg}"/>

  ${text(W / 2, 36, 'Vista general — Plataforma Fintech Wallet', 22, 'bold', 'middle')}

  <!-- FUENTES -->
  ${section(30, 60, 200, 200, 'Fuentes')}
  ${innerBox(45, 95, 170, 55, ['Cliente REST /', 'Postman'])}
  ${innerBox(45, 165, 170, 55, ['Integradores', 'API REST'])}

  <!-- INGRESO -->
  ${section(30, 280, 200, 130, 'Ingreso')}
  ${innerBox(45, 315, 170, 70, ['api-bff :3000', 'Gateway + Swagger', 'Correlation ID'])}

  <!-- ALMACENAMIENTO -->
  ${section(30, 430, 200, 170, 'Almacenamiento')}
  ${innerBox(45, 465, 170, 55, ['PostgreSQL', 'auth · wallet · txn', 'audit · admin'])}
  ${innerBox(45, 535, 170, 45, ['Redis', 'idempotencia · CB'])}

  <!-- SERVIDOR -->
  ${rect(260, 60, 720, 540, colors.server, colors.serverStroke, 2, 8)}
  ${text(280, 82, 'Servidor / Docker Compose', 14, 'bold', 'start', colors.serverStroke)}

  <!-- Queue & Workers -->
  ${section(280, 95, 200, 120, 'Queue y Workers')}
  ${innerBox(295, 130, 170, 55, ['RabbitMQ', 'event bus'])}
  ${innerBox(295, 195, 170, 55, ['transaction-worker', 'Outbox + Saga'])}

  <!-- Core transaccional -->
  ${section(500, 95, 230, 200, 'Core transaccional')}
  ${innerBox(515, 130, 200, 70, ['transaction-service', 'Ledger doble partida', 'Idempotencia · Saga'])}
  ${innerBox(515, 215, 200, 55, ['wallet-service', 'Balance SoT · movimientos'])}

  <!-- Eventos -->
  ${section(750, 95, 210, 200, 'Eventos')}
  ${innerBox(765, 130, 180, 55, ['Transactional Outbox', 'publicación confiable'])}
  ${innerBox(765, 200, 180, 55, ['Inbox', 'deduplicación'])}
  ${innerBox(765, 265, 180, 55, ['Saga orchestrator', 'compensación'])}

  <!-- Patrones -->
  ${section(280, 320, 680, 130, 'Patrones y reglas')}
  ${innerBox(295, 355, 150, 55, ['Double-entry', 'ledger SoT'])}
  ${innerBox(460, 355, 150, 55, ['Idempotencia', 'estilo Stripe'])}
  ${innerBox(625, 355, 150, 55, ['Circuit breaker', 'BFF → downstream'])}
  ${innerBox(790, 355, 150, 55, ['RFC 7807', 'errores dominio'])}

  <!-- Infra interna -->
  ${section(280, 470, 680, 110, 'Conexiones internas')}
  ${innerBox(295, 505, 200, 55, ['wallet → txn', 'lectura fuerte balance'])}
  ${innerBox(510, 505, 200, 55, ['txn → PG + Redis', 'escritura atómica'])}
  ${innerBox(725, 505, 220, 55, ['worker → RMQ', 'consume saga + outbox'])}

  <!-- PRESENTACIÓN -->
  ${section(1010, 60, 360, 200, 'Presentación')}
  ${innerBox(1025, 95, 155, 55, ['Consulta balance', '/ movimientos'])}
  ${innerBox(1195, 95, 160, 55, ['Crédito / débito', '/ transferencia'])}
  ${innerBox(1025, 165, 155, 55, ['Reversa', 'transacciones'])}
  ${innerBox(1195, 165, 160, 55, ['Admin', 'reconciliación'])}
  ${innerBox(1110, 235, 160, 45, ['Auditoría', 'cadena HMAC'])}

  <!-- API lateral -->
  ${section(1010, 280, 360, 200, 'API NestJS')}
  ${innerBox(1025, 315, 155, 70, ['auth-service', 'JWT · usuarios'])}
  ${innerBox(1195, 315, 160, 70, ['audit-service', 'eventos HMAC'])}
  ${innerBox(1110, 400, 160, 55, ['admin-service', 'reconciliación KPIs'])}

  <!-- Shared kernel -->
  ${section(1010, 500, 360, 100, 'Shared kernel')}
  ${innerBox(1025, 535, 330, 45, ['@fintech/shared-kernel — Money (decimal.js), enums, eventos de dominio'])}

  <!-- SALIDAS -->
  ${section(30, 630, 1340, 120, 'Salidas y observabilidad')}
  ${innerBox(45, 665, 200, 55, ['Health checks', '/live · /ready'])}
  ${innerBox(265, 665, 200, 55, ['Prometheus :9090', 'métricas'])}
  ${innerBox(485, 665, 200, 55, ['Grafana :3005', 'dashboards KPIs'])}
  ${innerBox(705, 665, 200, 55, ['Swagger', '/api/docs'])}
  ${innerBox(925, 665, 200, 55, ['Postman', 'colección REST'])}
  ${innerBox(1145, 665, 210, 55, ['API REST pública', 'integradores'])}

  <!-- LEYENDA -->
  ${rect(30, 780, 1340, 110, colors.white, colors.sectionStroke)}
  ${text(50, 808, 'Leyenda tecnológica', 14, 'bold')}
  ${rect(50, 825, 14, 14, colors.legendOs, colors.legendOs)}
  ${text(72, 837, 'Open Source:', 12, 'bold')}
  ${text(165, 837, 'NestJS · PostgreSQL · Redis · RabbitMQ · TypeORM · decimal.js · Docker · amqplib · ioredis', 12, 'normal', 'start', colors.textMuted)}
  ${rect(50, 855, 14, 14, colors.legendObs, colors.legendObs)}
  ${text(72, 867, 'Observabilidad:', 12, 'bold')}
  ${text(165, 867, 'Prometheus · Grafana · Pino (logs) · Correlation ID end-to-end', 12, 'normal', 'start', colors.textMuted)}

  <!-- Flechas principales -->
  ${arrow(230, 125, 280, 155)}
  ${arrow(230, 195, 280, 155)}
  ${arrow(230, 350, 260, 350)}
  ${arrow(215, 495, 260, 200)}
  ${arrow(215, 560, 260, 520)}
  ${arrow(480, 155, 500, 165)}
  ${arrow(730, 165, 750, 165)}
  ${arrow(980, 160, 1010, 130)}
  ${arrow(980, 350, 1010, 350)}
  ${arrow(620, 600, 620, 630)}
  ${arrow(1110, 260, 1110, 280)}
  ${arrow(1270, 455, 1270, 500)}
</svg>`;

writeFileSync(join(outDir, 'architecture.svg'), svg, 'utf8');
console.log('SVG written:', join(outDir, 'architecture.svg'));
