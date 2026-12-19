import { readFile } from 'node:fs/promises';
import { buffer } from 'node:stream/consumers';

export async function readJson(path, { input } = {}) {
  try {
    const bytes = input ? await buffer(input) : await readFile(path);
    let encoding = 'utf-8';
    if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
    if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';
    return JSON.parse(new TextDecoder(encoding, { fatal: true }).decode(bytes));
  } catch (error) {
    throw new Error('Could not read JSON from ' + path + ': ' + error.message, { cause: error });
  }
}
