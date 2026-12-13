import { readFile } from 'node:fs/promises';

export async function readJson(path) {
  try {
    const text = await readFile(path, 'utf8');
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error('Could not read JSON from ' + path + ': ' + error.message, { cause: error });
  }
}
