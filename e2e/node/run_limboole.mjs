import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const NEXT_CAP = 10; // as e2e/api.py

const frontend = process.argv[2];
const glue = path.join(frontend, 'public', 'limboole.js');
const wasm = path.join(frontend, 'public', 'limboole.wasm');
const wrapper = path.join(frontend, 'tools', 'limboole', 'limboole.js');
const iterateModule = path.join(frontend, 'tools', 'limboole', 'limbooleIterateModels.ts');
for (const file of [glue, wasm, wrapper, iterateModule]) {
    if (!fs.existsSync(file)) {
        console.error(`missing ${file}`);
        process.exit(1);
    }
}

// The browser environment the scripts expect.
globalThis.window = globalThis;
globalThis.__dirname = path.dirname(glue); // the Emscripten glue's Node branch reads it
vm.runInThisContext(fs.readFileSync(glue, 'utf8'), { filename: glue });
const createModule = globalThis.createLimbooleModule;
globalThis.createLimbooleModule = (options) =>
    createModule({
        ...options,
        wasmBinary: fs.readFileSync(wasm), 
        // As in the browser: leaving main() throws (and is caught) instead of exiting Node.
        quit: (status, toThrow) => {
            throw toThrow;
        },
    });
const { default: runLimboole } = await import(pathToFileURL(wrapper).href);
await window.LimbooleLoadedPromise;

// "Next model" is the frontend's own code. Node strips the TypeScript types; the hook below
// resolves the file's one "@/" import to the wrapper loaded above (the same module instance).
register(
    'data:text/javascript,' +
        encodeURIComponent(`
            export async function resolve(specifier, context, nextResolve) {
                if (specifier === '@/../tools/limboole/limboole') {
                    return { url: ${JSON.stringify(pathToFileURL(wrapper).href)}, shortCircuit: true };
                }
                return nextResolve(specifier, context);
            }`)
);
const { getNextLimbooleModel, hasAssignment, supportsModelIteration } = await import(pathToFileURL(iterateModule).href);

function answer({ mode, formula, iterate }) {
    const outputs = [runLimboole(window.Wrappers[mode], formula)];
    if (iterate && supportsModelIteration(String(mode)) && hasAssignment(outputs[0])) {
        while (outputs.length < NEXT_CAP) {
            const next = getNextLimbooleModel(formula, String(mode), outputs);
            if (next === null) break;
            outputs.push(next);
        }
    }
    return { outputs };
}

for await (const line of readline.createInterface({ input: process.stdin })) {
    if (line.trim()) {
        process.stdout.write(JSON.stringify(answer(JSON.parse(line))) + '\n');
    }
}
