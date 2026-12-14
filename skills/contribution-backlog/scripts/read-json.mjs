import { readFile } from 'node:fs/promises';

export async function readJson(path) {
  try {
    const bytes = await readFile(path);
    const utf16le = bytes[0] === 0xff && bytes[1] === 0xfe;
    const text = utf16le ? bytes.subarray(2).toString('utf16le') : bytes.toString('utf8');
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error('Could not read JSON from ' + path + ': ' + error.message, { cause: error });
  }
}
