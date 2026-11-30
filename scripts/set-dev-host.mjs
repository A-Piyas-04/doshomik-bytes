#!/usr/bin/env node
/**
 * Re-point the dev env files at this machine's current LAN IP.
 *
 * A laptop's Wi-Fi address changes whenever the router hands out a new lease,
 * and a stale address shows up as ERR_CONNECTION_TIMED_OUT on every request
 * while the API itself is running fine. Run `pnpm dev:host` after a network
 * change instead of editing three values by hand, then restart the API and
 * Expo (EXPO_PUBLIC_* is inlined at bundle time, PUBLIC_URL is read at boot).
 *
 *   pnpm dev:host              detect the LAN IP
 *   pnpm dev:host 10.0.2.2     set an explicit host (Android emulator)
 */
import { networkInterfaces } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Virtual adapters answer on an address no phone on the Wi-Fi can reach. */
const VIRTUAL = /vethernet|tailscale|wsl|virtualbox|vmware|hyper-v|loopback|docker/i;
const PREFERRED = ['wi-fi', 'wifi', 'wlan', 'ethernet'];

function detectHost() {
  const candidates = [];
  for (const [name, addrs] of Object.entries(networkInterfaces())) {
    if (VIRTUAL.test(name)) continue;
    for (const addr of addrs ?? []) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (addr.address.startsWith('169.254.')) continue; // link-local: no DHCP lease
      const rank = PREFERRED.findIndex((p) => name.toLowerCase().includes(p));
      candidates.push({ name, address: addr.address, rank: rank === -1 ? PREFERRED.length : rank });
    }
  }
  candidates.sort((a, b) => a.rank - b.rank);
  return candidates[0];
}

const explicit = process.argv[2];
const picked = explicit ? { address: explicit, name: 'argument' } : detectHost();

if (!picked) {
  console.error('No LAN IPv4 address found. Connect to Wi-Fi, or pass a host: pnpm dev:host 10.0.2.2');
  process.exit(1);
}

const host = picked.address;
const api = `http://${host}:3000`;

/** Replace a KEY=value line in place, leaving comments and order untouched. */
function setKey(file, key, value) {
  const path = join(root, file);
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    console.warn(`  skipped ${file} (not found — copy .env.example first)`);
    return;
  }
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  const next = pattern.test(text) ? text.replace(pattern, line) : `${text.trimEnd()}\n${line}\n`;
  if (next === text) {
    console.log(`  ${file}: ${key} already ${value}`);
    return;
  }
  writeFileSync(path, next);
  console.log(`  ${file}: ${key}=${value}`);
}

console.log(`Dev host -> ${host} (${picked.name})`);
setKey('apps/mobile/.env', 'EXPO_PUBLIC_API_URL', api);
setKey('apps/api/.env', 'PUBLIC_URL', api);
setKey(
  'apps/api/.env',
  'CORS_ORIGINS',
  `http://localhost:5173,http://localhost:8081,http://${host}:8081`,
);
console.log('\nRestart the API and Expo (clear the Metro cache: pnpm mobile -- -c).');
