// SPDX-License-Identifier: GPL-3.0-or-later
// Số phiên bản phải khớp ở mọi nơi đóng gói: package.json (gốc, server, web, shared), launcher, installer.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const version = JSON.parse(read('package.json')).version as string;

describe('Số phiên bản đồng bộ khi phát hành', () => {
  it('package.json của các gói', () => {
    for (const p of ['apps/server/package.json', 'apps/web/package.json', 'packages/shared/package.json']) expect(JSON.parse(read(p)).version, p).toBe(version);
  });
  it('launcher (thuộc tính file .exe) và manifest', () => {
    const cs = read('launcher/AgricultureHoloAI.cs');
    expect(cs).toContain(`AssemblyVersion("${version}.0")`);
    expect(cs).toContain(`AssemblyFileVersion("${version}.0")`);
    expect(read('launcher/app.manifest')).toContain(`version="${version}.0"`);
  });
  it('ghi chú build của installer', () => {
    expect(read('installer/AgricultureHoloAI.nsi')).toContain(`/DVERSION=${version} `);
  });
});
